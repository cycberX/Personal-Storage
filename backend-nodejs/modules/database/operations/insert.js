import { validateDocument, validateDocuments } from "../utils/validation.js";
import { DuplicateIdError, PartialFailureError } from "../utils/errors.js";
import { retryWithBackoff } from "../utils/retry.js";
import { defaultLogger } from "../utils/logger.js";

/**
 * Handles single and multi-document insert operations across physical shards.
 */
export class InsertOperations {
    constructor({ connectionManager, router, capacityManager, retryOptions = {}, logger = defaultLogger } = {}) {
        this.connectionManager = connectionManager;
        this.router = router;
        this.capacityManager = capacityManager;
        this.retryOptions = retryOptions;
        this.logger = logger;
    }

    /**
     * Inserts a single document into its designated physical shard.
     */
    async insertOne(database, collection, doc, options = {}) {
        validateDocument(doc);

        const route = this.router.routeById(doc._id);
        this.capacityManager.assertShardWritable(route.shardId);

        const executeInsert = async () => {
            const db = this.connectionManager.getDb(route.shardId, database);
            const col = db.collection(collection);

            try {
                const res = await col.insertOne(doc, options);

                // Dual-write support if bucket is currently undergoing migration
                if (route.isMigrating && route.migrationInfo && route.migrationInfo.targetShardId) {
                    try {
                        const targetDb = this.connectionManager.getDb(route.migrationInfo.targetShardId, database);
                        await targetDb.collection(collection).replaceOne(
                            { _id: doc._id },
                            doc,
                            { upsert: true }
                        );
                    } catch (targetErr) {
                        this.logger.warn("Dual-write to migration target failed", { error: targetErr.message });
                    }
                }

                return res;
            } catch (err) {
                if (err.code === 11000 || /E11000/i.test(err.message)) {
                    throw new DuplicateIdError(doc._id, route.shardId, err);
                }
                throw err;
            }
        };

        return await retryWithBackoff(executeInsert, this.retryOptions);
    }

    /**
     * Groups documents by physical shard, executes parallel inserts,
     * preserves original index mappings, and handles partial failures accurately.
     */
    async insertMany(database, collection, docs, options = {}) {
        validateDocuments(docs);

        if (docs.length === 0) {
            return {
                acknowledged: true,
                insertedCount: 0,
                insertedIds: {}
            };
        }

        // Group documents by destination shard
        const shardGroups = this.router.groupDocumentsByShard(docs);

        // Verify capacity on all destination shards first
        for (const shardId of shardGroups.keys()) {
            this.capacityManager.assertShardWritable(shardId);
        }

        const globalInsertedIds = {};
        const writeErrors = [];
        let totalInserted = 0;

        // Execute parallel inserts per shard group
        const groupTasks = Array.from(shardGroups.entries()).map(async ([shardId, items]) => {
            const shardDocs = items.map(item => item.doc);
            const db = this.connectionManager.getDb(shardId, database);
            const col = db.collection(collection);

            try {
                const result = await retryWithBackoff(async () => {
                    return await col.insertMany(shardDocs, {
                        ...options,
                        ordered: options.ordered !== undefined ? options.ordered : false
                    });
                }, this.retryOptions);

                // Map results back to original indices
                items.forEach((item, batchIdx) => {
                    globalInsertedIds[item.index] = item.doc._id;

                    // Dual-write if item bucket is migrating
                    if (item.isMigrating && item.migrationInfo && item.migrationInfo.targetShardId) {
                        const targetDb = this.connectionManager.getDb(item.migrationInfo.targetShardId, database);
                        targetDb.collection(collection).replaceOne(
                            { _id: item.doc._id },
                            item.doc,
                            { upsert: true }
                        ).catch(dualErr => {
                            this.logger.warn("Dual-write for migrating batch item failed", { error: dualErr.message });
                        });
                    }
                });

                totalInserted += items.length;
            } catch (err) {
                // Collect write errors with specific original document indices
                items.forEach((item, batchIdx) => {
                    writeErrors.push({
                        index: item.index,
                        _id: item.doc._id,
                        shardId,
                        message: err.message,
                        code: err.code
                    });
                });
            }
        });

        await Promise.all(groupTasks);

        if (writeErrors.length > 0) {
            throw new PartialFailureError(
                `insertMany encountered failures on ${writeErrors.length} document(s)`,
                {
                    successful: Object.keys(globalInsertedIds).map(Number),
                    failed: writeErrors.map(e => e.index),
                    errors: writeErrors
                }
            );
        }

        return {
            acknowledged: true,
            insertedCount: totalInserted,
            insertedIds: globalInsertedIds
        };
    }
}
