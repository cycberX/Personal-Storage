import { CapacityError } from "../utils/errors.js";
import { defaultLogger } from "../utils/logger.js";

/**
 * Monitors database storage statistics, enforces configured quotas,
 * evaluates utilization thresholds, and guides bucket rebalancing.
 */
export class CapacityManager {
    constructor({
        connectionManager,
        shardRegistry,
        thresholds = { normal: 0.70, warning: 0.70, critical: 0.85, full: 0.95 },
        intervalMs = 30000,
        logger = defaultLogger
    } = {}) {
        this.connectionManager = connectionManager;
        this.shardRegistry = shardRegistry;
        this.thresholds = thresholds;
        this.intervalMs = intervalMs;
        this.logger = logger;
        this.timer = null;
        this.isRunning = false;
    }

    start() {
        if (this.isRunning) return;
        this.isRunning = true;
        this.timer = setInterval(() => {
            this.evaluateAll().catch(err => {
                this.logger.error("Capacity evaluation cycle failed", { error: err.message });
            });
        }, this.intervalMs);
        if (this.timer.unref) {
            this.timer.unref();
        }
        this.logger.debug("Capacity manager started", { intervalMs: this.intervalMs });
    }

    stop() {
        if (this.timer) {
            clearInterval(this.timer);
            this.timer = null;
        }
        this.isRunning = false;
        this.logger.debug("Capacity manager stopped");
    }

    /**
     * Inspects storage statistics for a single shard.
     */
    async inspectShard(shardId) {
        const client = this.connectionManager.getConnection(shardId);
        try {
            // Run db.stats() on admin or default db to inspect storage statistics
            const stats = await client.db("admin").command({ dbStats: 1 }).catch(async () => {
                return await client.db().command({ dbStats: 1 });
            });

            const shard = this.shardRegistry.getShard(shardId);
            const maxStorageBytes = (shard && shard.capacity && shard.capacity.maxStorageBytes) || 0;

            const storageBytes = stats.storageSize || stats.dataSize || 0;
            const totalBytes = stats.fsTotalSize || maxStorageBytes;
            const usedBytes = stats.fsUsedSize || storageBytes;

            let percentUsed = 0;
            if (maxStorageBytes > 0) {
                percentUsed = storageBytes / maxStorageBytes;
            } else if (totalBytes > 0) {
                percentUsed = usedBytes / totalBytes;
            }

            // Determine status based on thresholds
            let status = "normal";
            if (percentUsed >= this.thresholds.full) {
                status = "full";
            } else if (percentUsed >= this.thresholds.critical) {
                status = "critical";
            } else if (percentUsed >= this.thresholds.warning) {
                status = "warning";
            }

            const capacityInfo = {
                maxStorageBytes,
                currentStorageBytes: storageBytes,
                percentUsed: Math.min(percentUsed, 1.0),
                status,
                dataSize: stats.dataSize || 0,
                indexSize: stats.indexSize || 0,
                storageSize: storageBytes,
                lastEvaluated: new Date()
            };

            this.shardRegistry.updateCapacity(shardId, capacityInfo);
            return capacityInfo;
        } catch (error) {
            this.logger.warn(`Could not collect storage stats for shard '${shardId}'`, { error: error.message });
            const existing = this.shardRegistry.getShard(shardId);
            return (existing && existing.capacity) ? existing.capacity : null;
        }
    }

    /**
     * Evaluates storage capacity across all active shards.
     */
    async evaluateAll() {
        const activeShards = this.shardRegistry.getActiveShards();
        const results = {};

        for (const shard of activeShards) {
            results[shard.id] = await this.inspectShard(shard.id);
        }

        return results;
    }

    /**
     * Checks if a destination shard has sufficient capacity for writes or migrations.
     */
    assertShardWritable(shardId) {
        const shard = this.shardRegistry.getShard(shardId);
        if (!shard) {
            throw new CapacityError(`Shard '${shardId}' does not exist in registry`);
        }

        if (shard.capacity.status === "full") {
            throw new CapacityError(
                `Shard '${shardId}' has reached FULL capacity (${(shard.capacity.percentUsed * 100).toFixed(1)}% used). Writes halted.`,
                { shardId, capacity: shard.capacity }
            );
        }
    }

    /**
     * Selects the best available candidate shard for rebalancing / new allocations.
     * Picks the active shard with the lowest utilization.
     */
    getBestTargetShard(excludeShardIds = []) {
        const candidates = this.shardRegistry.getActiveShards()
            .filter(s => !excludeShardIds.includes(s.id) && s.capacity.status !== "full" && s.capacity.status !== "critical")
            .sort((a, b) => a.capacity.percentUsed - b.capacity.percentUsed);

        if (candidates.length === 0) {
            throw new CapacityError("No healthy database shard with available storage capacity found");
        }

        return candidates[0];
    }
}
