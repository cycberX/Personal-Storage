import { PartialFailureError } from "../utils/errors.js";
import { defaultLogger } from "../utils/logger.js";

/**
 * Executes operations across multiple shards concurrently with bounded concurrency,
 * strict error accumulation, and partial result control.
 */
export class ScatterGatherEngine {
    constructor({ connectionManager, maxConcurrency = 10, logger = defaultLogger } = {}) {
        this.connectionManager = connectionManager;
        this.maxConcurrency = maxConcurrency;
        this.logger = logger;
    }

    /**
     * Executes a task function concurrently across a list of shard IDs.
     * fn: (shardId, connection) => Promise<any>
     */
    async executeAcrossShards(shardIds, fn, options = {}) {
        const { allowPartial = false, timeoutMs = 30000 } = options;

        if (!Array.isArray(shardIds) || shardIds.length === 0) {
            return [];
        }

        const results = [];
        const errors = [];
        const queue = [...shardIds];
        const executing = new Set();

        const runTask = async (shardId) => {
            try {
                const res = await this.connectionManager.executeOnShard(shardId, async (client, entry) => {
                    return await fn(shardId, client, entry);
                });
                results.push({ shardId, data: res });
            } catch (err) {
                this.logger.error(`Scatter operation failed on shard '${shardId}'`, { error: err.message });
                errors.push({ shardId, error: err });
            }
        };

        // Bounded concurrency pool
        const workers = [];
        const poolSize = Math.min(this.maxConcurrency, shardIds.length);

        for (let i = 0; i < poolSize; i++) {
            workers.push((async () => {
                while (queue.length > 0) {
                    const shardId = queue.shift();
                    if (shardId) {
                        await runTask(shardId);
                    }
                }
            })());
        }

        await Promise.all(workers);

        if (errors.length > 0) {
            if (!allowPartial) {
                const failedShardNames = errors.map(e => e.shardId).join(", ");
                throw new PartialFailureError(
                    `Scatter-gather operation failed on shard(s): ${failedShardNames}`,
                    {
                        successful: results.map(r => r.shardId),
                        failed: errors.map(e => e.shardId),
                        errors: errors.map(e => ({ shardId: e.shardId, message: e.error.message }))
                    }
                );
            }
        }

        return results.map(r => r.data);
    }
}
