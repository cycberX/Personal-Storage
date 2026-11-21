import { defaultLogger } from "../utils/logger.js";

/**
 * Manages virtual bucket mappings, caching, and state transitions.
 */
export class BucketManager {
    constructor({ totalBuckets = 1024, metadataManager, logger = defaultLogger } = {}) {
        this.totalBuckets = totalBuckets;
        this.metadataManager = metadataManager;
        this.logger = logger;

        // In-memory cache: array indexed by bucketId
        // Each entry: { bucketId, shardId, status, migrationStatus, version, updatedAt }
        this.bucketMap = new Array(totalBuckets);
        this.isLoaded = false;
    }

    /**
     * Initializes bucket cache from metadata database.
     */
    async initialize(activeShardIds) {
        const bucketDocs = await this.metadataManager.loadOrInitBuckets(this.totalBuckets, activeShardIds);
        for (const doc of bucketDocs) {
            this.bucketMap[doc.bucketId] = {
                bucketId: doc.bucketId,
                shardId: doc.shardId,
                status: doc.status || "active",
                migrationStatus: doc.migrationStatus || null,
                version: doc.version || 1,
                updatedAt: doc.updatedAt || new Date()
            };
        }
        this.isLoaded = true;
        this.logger.debug(`Loaded ${bucketDocs.length} virtual bucket allocations into cache`);
    }

    /**
     * Reloads bucket allocations from the metadata database.
     */
    async reload() {
        const bucketDocs = await this.metadataManager.bucketsCol.find({}).sort({ bucketId: 1 }).toArray();
        for (const doc of bucketDocs) {
            this.bucketMap[doc.bucketId] = {
                bucketId: doc.bucketId,
                shardId: doc.shardId,
                status: doc.status || "active",
                migrationStatus: doc.migrationStatus || null,
                version: doc.version || 1,
                updatedAt: doc.updatedAt || new Date()
            };
        }
    }

    getBucket(bucketId) {
        if (bucketId < 0 || bucketId >= this.totalBuckets) {
            throw new Error(`Invalid bucketId ${bucketId} (range is 0..${this.totalBuckets - 1})`);
        }
        return this.bucketMap[bucketId];
    }

    getShardIdForBucket(bucketId) {
        const bucket = this.getBucket(bucketId);
        if (!bucket || !bucket.shardId) {
            throw new Error(`Virtual bucket ${bucketId} is not assigned to any shard`);
        }
        return bucket.shardId;
    }

    getBucketsForShard(shardId) {
        const list = [];
        for (let i = 0; i < this.totalBuckets; i++) {
            const b = this.bucketMap[i];
            if (b && b.shardId === shardId) {
                list.push(b);
            }
        }
        return list;
    }

    isBucketMigrating(bucketId) {
        const b = this.getBucket(bucketId);
        return Boolean(b && b.status === "migrating" && b.migrationStatus);
    }

    getMigrationInfo(bucketId) {
        const b = this.getBucket(bucketId);
        return b ? b.migrationStatus : null;
    }

    /**
     * Updates in-memory bucket status when marking as migrating.
     */
    updateBucketLocal(bucketId, updates) {
        const current = this.getBucket(bucketId);
        if (current) {
            Object.assign(current, updates);
        }
    }

    /**
     * Calculates bucket distribution across shards.
     */
    getDistributionStats() {
        const stats = {};
        for (let i = 0; i < this.totalBuckets; i++) {
            const b = this.bucketMap[i];
            if (b) {
                stats[b.shardId] = (stats[b.shardId] || 0) + 1;
            }
        }
        return stats;
    }
}
