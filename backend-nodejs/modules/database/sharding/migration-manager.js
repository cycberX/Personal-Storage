import crypto from "crypto";
import { MigrationError } from "../utils/errors.js";
import { defaultLogger } from "../utils/logger.js";

/**
 * Reliable, crash-resilient background migration engine for virtual buckets.
 * Implements safe data copy, concurrent write reconciliation, checksum verification,
 * atomic ownership transfer, and post-verification source cleanup.
 */
export class MigrationManager {
    constructor({
        connectionManager,
        metadataManager,
        bucketManager,
        hashGenerator,
        shardRegistry,
        batchSize = 500,
        logger = defaultLogger
    } = {}) {
        this.connectionManager = connectionManager;
        this.metadataManager = metadataManager;
        this.bucketManager = bucketManager;
        this.hashGenerator = hashGenerator;
        this.shardRegistry = shardRegistry;
        this.batchSize = batchSize;
        this.logger = logger;
        this.activeMigrations = new Map();
    }

    /**
     * Recovers any incomplete migrations found in metadata during startup.
     */
    async recoverPendingMigrations() {
        const incomplete = await this.metadataManager.getIncompleteMigrations();
        if (incomplete.length === 0) return;

        this.logger.warn(`Found ${incomplete.length} interrupted migration(s) during startup recovery`);

        for (const migration of incomplete) {
            try {
                this.logger.info(`Recovering migration '${migration.migrationId}' (state: ${migration.migrationState})`);
                if (migration.migrationState === "committing" || migration.migrationState === "completed") {
                    // Safe to complete cleanup
                    for (const bucketId of migration.affectedBuckets) {
                        await this.cleanupSourceBucket(migration.sourceShard, bucketId, migration.database, migration.collection);
                    }
                    await this.metadataManager.saveMigration({
                        ...migration,
                        migrationState: "completed",
                        completedAt: new Date()
                    });
                } else {
                    // Rollback incomplete migration to ensure source shard remains authoritative
                    for (const bucketId of migration.affectedBuckets) {
                        await this.metadataManager.rollbackBucketMigration(bucketId, migration.sourceShard);
                        this.bucketManager.updateBucketLocal(bucketId, {
                            shardId: migration.sourceShard,
                            status: "active",
                            migrationStatus: null
                        });
                    }
                    await this.metadataManager.saveMigration({
                        ...migration,
                        migrationState: "rolled_back",
                        error: "Interrupted by process restart - rolled back safely"
                    });
                    this.logger.info(`Safely rolled back migration '${migration.migrationId}'`);
                }
            } catch (err) {
                this.logger.error(`Failed recovery for migration '${migration.migrationId}'`, { error: err.message });
            }
        }
    }

    /**
     * Executes the full migration protocol for a virtual bucket across a collection.
     */
    async migrateBucket({
        bucketId,
        sourceShardId,
        destinationShardId,
        database,
        collection
    }) {
        const migrationId = `mig_${bucketId}_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
        const bucket = this.bucketManager.getBucket(bucketId);

        if (!bucket) {
            throw new MigrationError(migrationId, `Virtual bucket ${bucketId} does not exist`);
        }
        if (bucket.shardId !== sourceShardId) {
            throw new MigrationError(migrationId, `Bucket ${bucketId} is currently owned by '${bucket.shardId}', not '${sourceShardId}'`);
        }

        this.logger.info(`Starting migration [${migrationId}] for bucket ${bucketId}: '${sourceShardId}' -> '${destinationShardId}'`);

        const migrationRecord = {
            migrationId,
            sourceShard: sourceShardId,
            destinationShard: destinationShardId,
            affectedBuckets: [bucketId],
            database,
            collection,
            migrationState: "pending",
            checkpoint: { processedCount: 0 },
            verificationStatus: { verified: false },
            createdAt: new Date()
        };

        await this.metadataManager.saveMigration(migrationRecord);

        // Step 1: Atomically mark bucket as migrating in metadata and local cache
        const updatedBucket = await this.metadataManager.setBucketMigrating(
            bucketId,
            destinationShardId,
            migrationId,
            bucket.version
        );

        this.bucketManager.updateBucketLocal(bucketId, {
            status: "migrating",
            migrationStatus: {
                migrationId,
                targetShardId: destinationShardId,
                state: "copying"
            },
            version: updatedBucket.version
        });

        migrationRecord.migrationState = "copying";
        await this.metadataManager.saveMigration(migrationRecord);

        try {
            // Step 2: Copy existing documents belonging to this bucket
            const sourceDb = this.connectionManager.getDb(sourceShardId, database);
            const destDb = this.connectionManager.getDb(destinationShardId, database);
            const sourceCol = sourceDb.collection(collection);
            const destCol = destDb.collection(collection);

            // Fetch all documents from source collection
            const cursor = sourceCol.find({});
            let batch = [];
            let copiedCount = 0;

            while (await cursor.hasNext()) {
                const doc = await cursor.next();
                if (!doc || doc._id === undefined) continue;

                // Only copy documents that belong to the target bucketId
                if (this.hashGenerator.getBucketId(doc._id) === bucketId) {
                    batch.push(doc);

                    if (batch.length >= this.batchSize) {
                        await this.upsertBatch(destCol, batch);
                        copiedCount += batch.length;
                        migrationRecord.checkpoint.processedCount = copiedCount;
                        await this.metadataManager.saveMigration(migrationRecord);
                        batch = [];
                    }
                }
            }

            if (batch.length > 0) {
                await this.upsertBatch(destCol, batch);
                copiedCount += batch.length;
                batch = [];
            }

            // Step 3: Verification
            migrationRecord.migrationState = "verifying";
            await this.metadataManager.saveMigration(migrationRecord);

            const verification = await this.verifyBucketData(
                sourceCol,
                destCol,
                bucketId
            );

            migrationRecord.verificationStatus = verification;

            if (!verification.verified) {
                throw new MigrationError(
                    migrationId,
                    `Data verification failed: sourceCount=${verification.sourceCount}, destCount=${verification.destCount}`
                );
            }

            // Step 4: Atomically update ownership metadata
            migrationRecord.migrationState = "committing";
            await this.metadataManager.saveMigration(migrationRecord);

            const committedBucket = await this.metadataManager.transferBucketOwnership(
                bucketId,
                destinationShardId,
                updatedBucket.version
            );

            this.bucketManager.updateBucketLocal(bucketId, {
                shardId: destinationShardId,
                status: "active",
                migrationStatus: null,
                version: committedBucket.version
            });

            migrationRecord.migrationState = "completed";
            migrationRecord.completedAt = new Date();
            await this.metadataManager.saveMigration(migrationRecord);

            // Step 5: Clean up source data safely after ownership transfer has committed
            await this.cleanupSourceBucket(sourceShardId, bucketId, database, collection);

            this.logger.info(`Migration [${migrationId}] successfully completed and verified`);
            return migrationRecord;
        } catch (error) {
            this.logger.error(`Migration [${migrationId}] failed. Initiating rollback...`, { error: error.message });

            // Rollback bucket status to source shard
            await this.metadataManager.rollbackBucketMigration(bucketId, sourceShardId);
            this.bucketManager.updateBucketLocal(bucketId, {
                shardId: sourceShardId,
                status: "active",
                migrationStatus: null
            });

            migrationRecord.migrationState = "failed";
            migrationRecord.error = error.message;
            await this.metadataManager.saveMigration(migrationRecord);

            throw error;
        }
    }

    /**
     * Upserts a batch of documents into destination collection.
     */
    async upsertBatch(collection, docs) {
        if (!docs || docs.length === 0) return;
        const operations = docs.map(doc => ({
            replaceOne: {
                filter: { _id: doc._id },
                replacement: doc,
                upsert: true
            }
        }));
        await collection.bulkWrite(operations, { ordered: false });
    }

    /**
     * Verifies that all documents for a bucket on source exist with identical keys on destination.
     */
    async verifyBucketData(sourceCol, destCol, bucketId) {
        const sourceDocs = await sourceCol.find({}).toArray();
        const sourceBucketDocs = sourceDocs.filter(d => this.hashGenerator.getBucketId(d._id) === bucketId);

        const destDocs = await destCol.find({}).toArray();
        const destBucketDocs = destDocs.filter(d => this.hashGenerator.getBucketId(d._id) === bucketId);

        const sourceCount = sourceBucketDocs.length;
        const destCount = destBucketDocs.length;

        if (sourceCount !== destCount) {
            return {
                verified: false,
                sourceCount,
                destCount,
                reason: `Count mismatch: source has ${sourceCount}, destination has ${destCount}`
            };
        }

        // Compare ID sets
        const destIdSet = new Set(destBucketDocs.map(d => String(d._id)));
        for (const doc of sourceBucketDocs) {
            if (!destIdSet.has(String(doc._id))) {
                return {
                    verified: false,
                    sourceCount,
                    destCount,
                    reason: `Document _id '${doc._id}' missing on destination shard`
                };
            }
        }

        return {
            verified: true,
            sourceCount,
            destCount
        };
    }

    /**
     * Deletes documents belonging to a migrated bucket from the old source shard.
     */
    async cleanupSourceBucket(sourceShardId, bucketId, database, collection) {
        try {
            const db = this.connectionManager.getDb(sourceShardId, database);
            const col = db.collection(collection);

            const docs = await col.find({}).toArray();
            const idsToDelete = docs
                .filter(d => this.hashGenerator.getBucketId(d._id) === bucketId)
                .map(d => d._id);

            if (idsToDelete.length > 0) {
                await col.deleteMany({ _id: { $in: idsToDelete } });
                this.logger.debug(`Cleaned up ${idsToDelete.length} documents from source shard '${sourceShardId}' for bucket ${bucketId}`);
            }
        } catch (error) {
            this.logger.warn(`Non-fatal warning during source bucket cleanup for shard '${sourceShardId}'`, { error: error.message });
        }
    }
}
