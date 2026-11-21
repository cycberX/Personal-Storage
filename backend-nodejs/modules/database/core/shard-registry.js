import { maskUri } from "../utils/logger.js";

/**
 * Registry storing in-memory shard metadata, synchronized with the metadata database.
 */
export class ShardRegistry {
    constructor() {
        // Map of shardId -> ShardInfo
        this.shards = new Map();
    }

    /**
     * Registers or updates a shard in the registry.
     */
    registerShard({
        id,
        uri,
        dbPrefix = "",
        status = "active",
        capacity = null,
        health = null,
        createdAt = new Date(),
        updatedAt = new Date()
    }) {
        const existing = this.shards.get(id);
        const entry = {
            id,
            uri,
            dbPrefix: dbPrefix || (existing ? existing.dbPrefix : ""),
            status: status || (existing ? existing.status : "active"),
            capacity: capacity || (existing ? existing.capacity : {
                maxStorageBytes: 0,
                currentStorageBytes: 0,
                percentUsed: 0,
                status: "normal"
            }),
            health: health || (existing ? existing.health : {
                isAlive: true,
                latencyMs: 0,
                lastChecked: new Date(),
                errorCount: 0
            }),
            createdAt: existing ? existing.createdAt : createdAt,
            updatedAt: updatedAt
        };

        this.shards.set(id, entry);
        return entry;
    }

    getShard(shardId) {
        return this.shards.get(shardId) || null;
    }

    hasShard(shardId) {
        return this.shards.has(shardId);
    }

    getAllShards() {
        return Array.from(this.shards.values());
    }

    getShardIds() {
        return Array.from(this.shards.keys());
    }

    getActiveShards() {
        return this.getAllShards().filter(s => s.status === "active" && s.health.isAlive);
    }

    getAvailableShardsForAllocation() {
        return this.getAllShards().filter(s =>
            s.status === "active" &&
            s.health.isAlive &&
            s.capacity.status !== "full" &&
            s.capacity.status !== "critical"
        );
    }

    updateStatus(shardId, status) {
        const shard = this.shards.get(shardId);
        if (shard) {
            shard.status = status;
            shard.updatedAt = new Date();
        }
    }

    updateCapacity(shardId, capacityInfo) {
        const shard = this.shards.get(shardId);
        if (shard) {
            shard.capacity = {
                ...shard.capacity,
                ...capacityInfo
            };
            shard.updatedAt = new Date();
        }
    }

    updateHealth(shardId, healthInfo) {
        const shard = this.shards.get(shardId);
        if (shard) {
            shard.health = {
                ...shard.health,
                ...healthInfo,
                lastChecked: new Date()
            };
            shard.updatedAt = new Date();
        }
    }

    toSafeJSON() {
        return this.getAllShards().map(s => ({
            ...s,
            uri: maskUri(s.uri)
        }));
    }
}
