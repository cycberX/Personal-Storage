import { MetadataError } from "../utils/errors.js";
import { defaultLogger, maskUri } from "../utils/logger.js";

/**
 * Concurrency-safe Metadata Manager that persists and synchronizes
 * shard registry, virtual bucket ownership, collection specs, and migration states.
 */
export class MetadataManager {
    constructor({ connectionManager, metadataDbName = "__shard_metadata", logger = defaultLogger } = {}) {
        this.connectionManager = connectionManager;
        this.metadataDbName = metadataDbName;
        this.logger = logger;
        this.initialized = false;
    }

    get db() {
        return this.connectionManager.getMetadataDb(this.metadataDbName);
    }

    get shardsCol() {
        return this.db.collection("__shards");
    }

    get bucketsCol() {
        return this.db.collection("__buckets");
    }

    get collectionsCol() {
        return this.db.collection("__collections");
    }

    get migrationsCol() {
        return this.db.collection("__migrations");
    }

    /**
     * Initializes metadata collections and unique indexes.
     */
    async initialize() {
        if (this.initialized) return;

        try {
            await this.shardsCol.createIndex({ shardId: 1 }, { unique: true });
            await this.bucketsCol.createIndex({ bucketId: 1 }, { unique: true });
            await this.collectionsCol.createIndex({ database: 1, collection: 1 }, { unique: true });
            await this.migrationsCol.createIndex({ migrationId: 1 }, { unique: true });
            this.initialized = true;
            this.logger.debug("Metadata database initialized with required schema and indexes");
        } catch (error) {
            this.logger.error("Failed to initialize metadata collections", { error: error.message });
            throw new MetadataError(`Initialization of metadata failed: ${error.message}`);
        }
    }

    /**
     * Synchronizes registered shards into the metadata collection.
     */
    async syncShards(shardList) {
        await this.initialize();
        const now = new Date();

        for (const shard of shardList) {
            await this.shardsCol.updateOne(
                { shardId: shard.id },
                {
                    $setOnInsert: {
                        shardId: shard.id,
                        createdAt: now
                    },
                    $set: {
                        connectionRef: shard.uri,
                        dbPrefix: shard.dbPrefix || "",
                        status: shard.status || "active",
                        capacity: shard.capacity || {},
                        health: shard.health || {},
                        updatedAt: now
                    }
                },
                { upsert: true }
            );
        }

        // Return latest list of all shards recorded in metadata
        return await this.shardsCol.find({}).toArray();
    }

    /**
     * Loads or initializes the virtual bucket allocation.
     * If buckets don't exist yet, evenly assigns 0..totalBuckets-1 to active shards.
     */
    async loadOrInitBuckets(totalBuckets, activeShardIds) {
        await this.initialize();

        if (!activeShardIds || activeShardIds.length === 0) {
            throw new MetadataError("Cannot initialize bucket ownership without active shards");
        }

        const existingCount = await this.bucketsCol.countDocuments({});
        if (existingCount === 0) {
            this.logger.info(`Initializing ${totalBuckets} virtual buckets across ${activeShardIds.length} shards`);
            const docs = [];
            const now = new Date();

            for (let b = 0; b < totalBuckets; b++) {
                const assignedShard = activeShardIds[b % activeShardIds.length];
                docs.push({
                    bucketId: b,
                    shardId: assignedShard,
                    status: "active",
                    migrationStatus: null,
                    version: 1,
                    updatedAt: now
                });
            }

            // Insert in batches of 1000
            for (let i = 0; i < docs.length; i += 1000) {
                const batch = docs.slice(i, i + 1000);
                await this.bucketsCol.insertMany(batch);
            }
        }

        // Load all bucket mappings
        const buckets = await this.bucketsCol.find({}).sort({ bucketId: 1 }).toArray();
        return buckets;
    }

    /**
     * Atomically marks a bucket as migrating with optimistic concurrency control.
     */
    async setBucketMigrating(bucketId, targetShardId, migrationId, expectedVersion) {
        const now = new Date();
        const filter = { bucketId };
        if (typeof expectedVersion === "number") {
            filter.version = expectedVersion;
        }

        const result = await this.bucketsCol.findOneAndUpdate(
            filter,
            {
                $set: {
                    status: "migrating",
                    migrationStatus: {
                        migrationId,
                        targetShardId,
                        state: "copying",
                        startedAt: now
                    },
                    updatedAt: now
                },
                $inc: { version: 1 }
            },
            { returnDocument: "after" }
        );

        if (!result) {
            throw new MetadataError(`Concurrent conflict marking bucket ${bucketId} as migrating (version mismatch)`);
        }

        return result;
    }

    /**
     * Atomically transfers bucket ownership to a new shard after verification.
     */
    async transferBucketOwnership(bucketId, newShardId, expectedVersion) {
        const now = new Date();
        const filter = { bucketId };
        if (typeof expectedVersion === "number") {
            filter.version = expectedVersion;
        }

        const result = await this.bucketsCol.findOneAndUpdate(
            filter,
            {
                $set: {
                    shardId: newShardId,
                    status: "active",
                    migrationStatus: null,
                    updatedAt: now
                },
                $inc: { version: 1 }
            },
            { returnDocument: "after" }
        );

        if (!result) {
            throw new MetadataError(`Concurrent conflict transferring ownership of bucket ${bucketId} (version mismatch)`);
        }

        return result;
    }

    /**
     * Rolls back a bucket's migration status in case of migration failure.
     */
    async rollbackBucketMigration(bucketId, originalShardId) {
        const now = new Date();
        return await this.bucketsCol.findOneAndUpdate(
            { bucketId },
            {
                $set: {
                    shardId: originalShardId,
                    status: "active",
                    migrationStatus: null,
                    updatedAt: now
                },
                $inc: { version: 1 }
            },
            { returnDocument: "after" }
        );
    }

    /**
     * Records or updates a migration record.
     */
    async saveMigration(migrationDoc) {
        const now = new Date();
        const { migrationId, createdAt, ...fieldsToUpdate } = migrationDoc;
        await this.migrationsCol.updateOne(
            { migrationId },
            {
                $setOnInsert: {
                    migrationId,
                    createdAt: createdAt || now
                },
                $set: {
                    ...fieldsToUpdate,
                    updatedAt: now
                }
            },
            { upsert: true }
        );
    }

    /**
     * Finds incomplete migrations for startup recovery.
     */
    async getIncompleteMigrations() {
        return await this.migrationsCol.find({
            migrationState: { $in: ["pending", "copying", "verifying", "committing"] }
        }).toArray();
    }

    /**
     * Registers a collection and saves index metadata.
     */
    async registerCollection(database, collection, routingConfig = {}) {
        const now = new Date();
        await this.collectionsCol.updateOne(
            { database, collection },
            {
                $setOnInsert: {
                    database,
                    collection,
                    createdAt: now,
                    indexes: []
                },
                $set: {
                    routingConfig,
                    status: "active",
                    updatedAt: now
                }
            },
            { upsert: true }
        );
    }

    /**
     * Saves an index specification for a collection.
     */
    async saveIndex(database, collection, indexSpec, options = {}) {
        const now = new Date();
        await this.collectionsCol.updateOne(
            { database, collection },
            {
                $addToSet: {
                    indexes: {
                        spec: indexSpec,
                        options: options,
                        createdAt: now
                    }
                },
                $set: { updatedAt: now }
            },
            { upsert: true }
        );
    }

    /**
     * Gets all registered indexes for a collection.
     */
    async getCollectionIndexes(database, collection) {
        const doc = await this.collectionsCol.findOne({ database, collection });
        return (doc && doc.indexes) ? doc.indexes : [];
    }
}
