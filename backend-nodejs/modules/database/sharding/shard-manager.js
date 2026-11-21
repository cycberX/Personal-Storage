import { defaultLogger } from "../utils/logger.js";

/**
 * Orchestrates cluster shard topology changes: adding new shards,
 * replicating indexes, and balancing virtual buckets across physical nodes.
 */
export class ShardManager {
    constructor({
        connectionManager,
        shardRegistry,
        metadataManager,
        bucketManager,
        migrationManager,
        logger = defaultLogger
    } = {}) {
        this.connectionManager = connectionManager;
        this.shardRegistry = shardRegistry;
        this.metadataManager = metadataManager;
        this.bucketManager = bucketManager;
        this.migrationManager = migrationManager;
        this.logger = logger;
    }

    /**
     * Adds a new physical shard to the cluster.
     * Replicates existing collection indexes and triggers bucket rebalancing.
     */
    async addShard(shardConfig) {
        this.logger.info(`Adding new physical shard '${shardConfig.id}' to cluster`);

        // 1. Register with Connection Manager & Connect
        const entry = this.connectionManager.registerShard(shardConfig);
        await entry.client.connect();
        entry.status = "connected";

        // 2. Register in ShardRegistry & Metadata DB
        this.shardRegistry.registerShard(shardConfig);
        await this.metadataManager.syncShards([shardConfig]);

        // 3. Replicate all registered collection indexes to the new shard
        const collections = await this.metadataManager.collectionsCol.find({ status: "active" }).toArray();
        for (const colMeta of collections) {
            const db = this.connectionManager.getDb(shardConfig.id, colMeta.database);
            const col = db.collection(colMeta.collection);

            if (Array.isArray(colMeta.indexes) && colMeta.indexes.length > 0) {
                for (const idx of colMeta.indexes) {
                    try {
                        await col.createIndex(idx.spec, idx.options || {});
                        this.logger.debug(`Replicated index to new shard '${shardConfig.id}' on ${colMeta.database}.${colMeta.collection}`, { index: idx.spec });
                    } catch (idxErr) {
                        this.logger.warn(`Failed replicating index to new shard '${shardConfig.id}'`, { error: idxErr.message });
                    }
                }
            }
        }

        this.logger.info(`New shard '${shardConfig.id}' successfully connected and configured`);
        return entry;
    }

    /**
     * Calculates and executes virtual bucket rebalancing across active shards.
     */
    async rebalance(database, collection) {
        const activeShards = this.shardRegistry.getActiveShards();
        if (activeShards.length <= 1) return;

        const targetPerShard = Math.floor(this.bucketManager.totalBuckets / activeShards.length);
        this.logger.info(`Calculating bucket rebalancing (target ~${targetPerShard} buckets per shard)`);

        for (const shard of activeShards) {
            const myBuckets = this.bucketManager.getBucketsForShard(shard.id);
            if (myBuckets.length > targetPerShard) {
                const excessCount = myBuckets.length - targetPerShard;
                const bucketsToMove = myBuckets.slice(0, excessCount);

                // Find a shard with fewer than target buckets
                for (const bucket of bucketsToMove) {
                    const recipient = activeShards.find(s =>
                        s.id !== shard.id &&
                        this.bucketManager.getBucketsForShard(s.id).length < targetPerShard
                    );

                    if (recipient && database && collection) {
                        try {
                            await this.migrationManager.migrateBucket({
                                bucketId: bucket.bucketId,
                                sourceShardId: shard.id,
                                destinationShardId: recipient.id,
                                database,
                                collection
                            });
                        } catch (err) {
                            this.logger.error(`Rebalance migration failed for bucket ${bucket.bucketId}`, { error: err.message });
                        }
                    }
                }
            }
        }
    }
}
