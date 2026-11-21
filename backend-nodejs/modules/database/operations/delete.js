/**
 * Handles single and multi-document delete operations across distributed shards.
 */
export class DeleteOperations {
    constructor({ connectionManager, router, scatterGather, shardRegistry, findOps } = {}) {
        this.connectionManager = connectionManager;
        this.router = router;
        this.scatterGather = scatterGather;
        this.shardRegistry = shardRegistry;
        this.findOps = findOps;
    }

    /**
     * Deletes at most one document matching the filter.
     */
    async deleteOne(database, collection, filter = {}, options = {}) {
        const route = this.router.routeFilter(filter);

        if (route.type === "DIRECT_SINGLE") {
            const db = this.connectionManager.getDb(route.shardId, database);
            return await db.collection(collection).deleteOne(filter, options);
        }

        // Scatter-gather for deleteOne: Find the single target document first
        const doc = await this.findOps.findOne(database, collection, filter, { projection: { _id: 1 } });
        if (!doc) {
            return {
                acknowledged: true,
                deletedCount: 0
            };
        }

        const targetRoute = this.router.routeById(doc._id);
        const db = this.connectionManager.getDb(targetRoute.shardId, database);
        return await db.collection(collection).deleteOne({ _id: doc._id }, options);
    }

    /**
     * Deletes all documents matching the filter across all active shards.
     */
    async deleteMany(database, collection, filter = {}, options = {}) {
        const route = this.router.routeFilter(filter);

        if (route.type === "DIRECT_SINGLE") {
            const db = this.connectionManager.getDb(route.shardId, database);
            return await db.collection(collection).deleteMany(filter, options);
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
                return await db.collection(collection).deleteMany(shardFilter, options);
            }
        );

        let deletedCount = 0;
        for (const res of results) {
            deletedCount += res.deletedCount || 0;
        }

        return {
            acknowledged: true,
            deletedCount
        };
    }

    /**
     * Atomically finds and deletes a document.
     */
    async findOneAndDelete(database, collection, filter = {}, options = {}) {
        const route = this.router.routeFilter(filter);

        if (route.type === "DIRECT_SINGLE") {
            const db = this.connectionManager.getDb(route.shardId, database);
            return await db.collection(collection).findOneAndDelete(filter, options);
        }

        const doc = await this.findOps.findOne(database, collection, filter, { projection: { _id: 1 } });
        if (!doc) return null;

        const targetRoute = this.router.routeById(doc._id);
        const db = this.connectionManager.getDb(targetRoute.shardId, database);
        return await db.collection(collection).findOneAndDelete({ _id: doc._id }, options);
    }
}
