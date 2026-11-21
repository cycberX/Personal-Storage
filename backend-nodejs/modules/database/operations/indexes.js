import { defaultLogger } from "../utils/logger.js";

/**
 * Manages index creation, metadata registration, and cross-shard replication.
 */
export class IndexOperations {
    constructor({ connectionManager, metadataManager, shardRegistry, scatterGather, logger = defaultLogger } = {}) {
        this.connectionManager = connectionManager;
        this.metadataManager = metadataManager;
        this.shardRegistry = shardRegistry;
        this.scatterGather = scatterGather;
        this.logger = logger;
    }

    /**
     * Creates an index across all active shards and records it in collection metadata.
     */
    async createIndex(database, collection, keys, options = {}) {
        const activeShardIds = this.shardRegistry.getActiveShards().map(s => s.id);

        // 1. Record in metadata registry first
        await this.metadataManager.saveIndex(database, collection, keys, options);

        // 2. Execute index creation across all physical shards
        let indexName = null;
        await this.scatterGather.executeAcrossShards(
            activeShardIds,
            async (shardId) => {
                const db = this.connectionManager.getDb(shardId, database);
                const col = db.collection(collection);
                const res = await col.createIndex(keys, options);
                indexName = res;
                return res;
            }
        );

        this.logger.info(`Created index '${indexName}' across ${activeShardIds.length} shards for ${database}.${collection}`);
        return indexName;
    }

    /**
     * Creates multiple indexes across all active shards.
     */
    async createIndexes(database, collection, indexSpecs = [], options = {}) {
        const activeShardIds = this.shardRegistry.getActiveShards().map(s => s.id);

        for (const spec of indexSpecs) {
            await this.metadataManager.saveIndex(database, collection, spec.key, spec);
        }

        const results = await this.scatterGather.executeAcrossShards(
            activeShardIds,
            async (shardId) => {
                const db = this.connectionManager.getDb(shardId, database);
                return await db.collection(collection).createIndexes(indexSpecs, options);
            }
        );

        return results[0] || [];
    }

    /**
     * Lists indexes across shards, unifying index definitions.
     */
    async listIndexes(database, collection) {
        const activeShardIds = this.shardRegistry.getActiveShards().map(s => s.id);
        if (activeShardIds.length === 0) return [];

        // Fetch from first available shard and supplement with metadata
        const firstShardId = activeShardIds[0];
        const db = this.connectionManager.getDb(firstShardId, database);
        const shardIndexes = await db.collection(collection).listIndexes().toArray().catch(() => []);

        return shardIndexes;
    }

    /**
     * Drops an index across all active shards.
     */
    async dropIndex(database, collection, indexName, options = {}) {
        const activeShardIds = this.shardRegistry.getActiveShards().map(s => s.id);
        await this.scatterGather.executeAcrossShards(
            activeShardIds,
            async (shardId) => {
                const db = this.connectionManager.getDb(shardId, database);
                return await db.collection(collection).dropIndex(indexName, options).catch(() => {});
            }
        );
        return true;
    }
}
