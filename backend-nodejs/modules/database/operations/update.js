import { validateDocument } from "../utils/validation.js";
import { MissingIdError } from "../utils/errors.js";

/**
 * Handles update and replace operations across distributed shards.
 */
export class UpdateOperations {
    constructor({ connectionManager, router, scatterGather, shardRegistry, findOps } = {}) {
        this.connectionManager = connectionManager;
        this.router = router;
        this.scatterGather = scatterGather;
        this.shardRegistry = shardRegistry;
        this.findOps = findOps;
    }

    /**
     * Updates a single document matching the filter.
     * Prevents multi-shard single-update races by finding the target first when scatter-gathering.
     */
    async updateOne(database, collection, filter = {}, update = {}, options = {}) {
        const route = this.router.routeFilter(filter);

        if (route.type === "DIRECT_SINGLE") {
            const db = this.connectionManager.getDb(route.shardId, database);
            return await db.collection(collection).updateOne(filter, update, options);
        }

        // Scatter-gather for updateOne: Find the single matching document first
        const doc = await this.findOps.findOne(database, collection, filter, { projection: { _id: 1 } });
        if (!doc) {
            if (options.upsert) {
                // For upsert, an _id must be resolvable from filter or update
                const idCandidate = filter._id || (update.$set && update.$set._id) || (update.$setOnInsert && update.$setOnInsert._id);
                if (!idCandidate) {
                    throw new MissingIdError("Cannot perform upsert without a resolvable '_id' field");
                }
                const upsertRoute = this.router.routeById(idCandidate);
                const db = this.connectionManager.getDb(upsertRoute.shardId, database);
                return await db.collection(collection).updateOne(filter, update, options);
            }
            return {
                acknowledged: true,
                matchedCount: 0,
                modifiedCount: 0,
                upsertedId: null,
                upsertedCount: 0
            };
        }

        const targetRoute = this.router.routeById(doc._id);
        const db = this.connectionManager.getDb(targetRoute.shardId, database);
        return await db.collection(collection).updateOne({ _id: doc._id }, update, options);
    }

    /**
     * Updates all documents matching the filter across all physical shards.
     */
    async updateMany(database, collection, filter = {}, update = {}, options = {}) {
        const route = this.router.routeFilter(filter);

        if (route.type === "DIRECT_SINGLE") {
            const db = this.connectionManager.getDb(route.shardId, database);
            return await db.collection(collection).updateMany(filter, update, options);
        }

        const targetShards = route.type === "DIRECT_MULTI"
            ? Array.from(route.shardMap.keys())
            : this.shardRegistry.getActiveShards().map(s => s.id);

        const results = await this.scatterGather.executeAcrossShards(
            targetShards,
            async (shardId) => {
                const db = this.connectionManager.getDb(shardId, database);
                const shardFilter = route.type === "DIRECT_MULTI"
                    ? { ...filter, _id: { $in: route.shardMap.get(shardId) } }
                    : filter;
                return await db.collection(collection).updateMany(shardFilter, update, options);
            }
        );

        let matchedCount = 0;
        let modifiedCount = 0;
        let upsertedCount = 0;
        let upsertedId = null;

        for (const res of results) {
            matchedCount += res.matchedCount || 0;
            modifiedCount += res.modifiedCount || 0;
            upsertedCount += res.upsertedCount || 0;
            if (res.upsertedId) upsertedId = res.upsertedId;
        }

        return {
            acknowledged: true,
            matchedCount,
            modifiedCount,
            upsertedId,
            upsertedCount
        };
    }

    /**
     * Replaces a single document matching the filter.
     */
    async replaceOne(database, collection, filter = {}, replacement = {}, options = {}) {
        validateDocument(replacement);

        const route = this.router.routeFilter(filter);

        if (route.type === "DIRECT_SINGLE") {
            const db = this.connectionManager.getDb(route.shardId, database);
            return await db.collection(collection).replaceOne(filter, replacement, options);
        }

        const doc = await this.findOps.findOne(database, collection, filter, { projection: { _id: 1 } });
        if (!doc) {
            if (options.upsert) {
                const targetRoute = this.router.routeById(replacement._id);
                const db = this.connectionManager.getDb(targetRoute.shardId, database);
                return await db.collection(collection).replaceOne(filter, replacement, options);
            }
            return {
                acknowledged: true,
                matchedCount: 0,
                modifiedCount: 0,
                upsertedId: null,
                upsertedCount: 0
            };
        }

        const targetRoute = this.router.routeById(doc._id);
        const db = this.connectionManager.getDb(targetRoute.shardId, database);
        return await db.collection(collection).replaceOne({ _id: doc._id }, replacement, options);
    }

    /**
     * Atomically finds and updates a document.
     */
    async findOneAndUpdate(database, collection, filter = {}, update = {}, options = {}) {
        const route = this.router.routeFilter(filter);

        if (route.type === "DIRECT_SINGLE") {
            const db = this.connectionManager.getDb(route.shardId, database);
            return await db.collection(collection).findOneAndUpdate(filter, update, options);
        }

        const doc = await this.findOps.findOne(database, collection, filter, { projection: { _id: 1 } });
        if (!doc) return null;

        const targetRoute = this.router.routeById(doc._id);
        const db = this.connectionManager.getDb(targetRoute.shardId, database);
        return await db.collection(collection).findOneAndUpdate({ _id: doc._id }, update, options);
    }

    /**
     * Atomically finds and replaces a document.
     */
    async findOneAndReplace(database, collection, filter = {}, replacement = {}, options = {}) {
        validateDocument(replacement);

        const route = this.router.routeFilter(filter);

        if (route.type === "DIRECT_SINGLE") {
            const db = this.connectionManager.getDb(route.shardId, database);
            return await db.collection(collection).findOneAndReplace(filter, replacement, options);
        }

        const doc = await this.findOps.findOne(database, collection, filter, { projection: { _id: 1 } });
        if (!doc) return null;

        const targetRoute = this.router.routeById(doc._id);
        const db = this.connectionManager.getDb(targetRoute.shardId, database);
        return await db.collection(collection).findOneAndReplace({ _id: doc._id }, replacement, options);
    }
}
