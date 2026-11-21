import { validateId } from "../utils/validation.js";

/**
 * High-performance Shard Router that resolves physical database targets
 * using Stable Hashing + Virtual Buckets + Metadata Mapping.
 */
export class ShardRouter {
    constructor({ hashGenerator, bucketManager, shardRegistry } = {}) {
        this.hashGenerator = hashGenerator;
        this.bucketManager = bucketManager;
        this.shardRegistry = shardRegistry;
    }

    /**
     * Resolves the target shard and virtual bucket for a given _id.
     */
    routeById(id) {
        validateId(id);
        const bucketId = this.hashGenerator.getBucketId(id);
        const shardId = this.bucketManager.getShardIdForBucket(bucketId);
        const isMigrating = this.bucketManager.isBucketMigrating(bucketId);
        const migrationInfo = this.bucketManager.getMigrationInfo(bucketId);

        return {
            id,
            bucketId,
            shardId,
            isMigrating,
            migrationInfo
        };
    }

    /**
     * Groups an array of documents by their resolved physical destination shard.
     * Preserves original array indexes for accurate MongoDB result mapping.
     */
    groupDocumentsByShard(docs) {
        // Map of shardId -> Array<{ doc, index, bucketId, isMigrating, migrationInfo }>
        const shardGroups = new Map();

        for (let i = 0; i < docs.length; i++) {
            const doc = docs[i];
            const route = this.routeById(doc._id);

            let group = shardGroups.get(route.shardId);
            if (!group) {
                group = [];
                shardGroups.set(route.shardId, group);
            }

            group.push({
                doc,
                index: i,
                bucketId: route.bucketId,
                isMigrating: route.isMigrating,
                migrationInfo: route.migrationInfo
            });
        }

        return shardGroups;
    }

    /**
     * Analyzes a query filter to determine if it can be routed directly
     * to a single shard, a subset of shards, or requires scatter-gather.
     */
    routeFilter(filter = {}) {
        if (!filter || typeof filter !== "object") {
            return {
                type: "SCATTER_GATHER",
                shardIds: this.shardRegistry.getActiveShards().map(s => s.id)
            };
        }

        // Direct Route: exact _id match
        if (filter._id !== undefined && filter._id !== null) {
            // Case 1: _id is primitive / ObjectId / Direct value
            if (typeof filter._id !== "object" || filter._id._bsontype) {
                try {
                    const route = this.routeById(filter._id);
                    return {
                        type: "DIRECT_SINGLE",
                        shardId: route.shardId,
                        bucketId: route.bucketId,
                        isMigrating: route.isMigrating,
                        migrationInfo: route.migrationInfo,
                        filter
                    };
                } catch {
                    // Fallback to scatter-gather if invalid ID format
                }
            }

            // Case 2: _id is { $eq: value }
            if (filter._id.$eq !== undefined && filter._id.$eq !== null) {
                try {
                    const route = this.routeById(filter._id.$eq);
                    return {
                        type: "DIRECT_SINGLE",
                        shardId: route.shardId,
                        bucketId: route.bucketId,
                        isMigrating: route.isMigrating,
                        migrationInfo: route.migrationInfo,
                        filter
                    };
                } catch {
                    // Fallback to scatter-gather
                }
            }

            // Case 3: _id is { $in: [id1, id2, ...] }
            if (Array.isArray(filter._id.$in) && filter._id.$in.length > 0) {
                const shardMap = new Map(); // shardId -> Array<id>

                for (const id of filter._id.$in) {
                    try {
                        const route = this.routeById(id);
                        let idList = shardMap.get(route.shardId);
                        if (!idList) {
                            idList = [];
                            shardMap.set(route.shardId, idList);
                        }
                        idList.push(id);
                    } catch {
                        // Skip or fallback
                    }
                }

                if (shardMap.size > 0) {
                    return {
                        type: "DIRECT_MULTI",
                        shardMap, // Map<shardId, Array<id>>
                        filter
                    };
                }
            }
        }

        // Fallback: Scatter-gather across all active shards
        return {
            type: "SCATTER_GATHER",
            shardIds: this.shardRegistry.getActiveShards().map(s => s.id),
            filter
        };
    }
}
