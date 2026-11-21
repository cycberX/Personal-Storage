import { PaginationEngine } from "../query/pagination.js";
import { ResultMerger } from "../query/result-merger.js";

/**
 * Cursor implementation providing MongoDB-compatible chaining for distributed queries.
 */
export class ShardedCursor {
    constructor({ database, collection, filter, queryPlanner, scatterGather, connectionManager }) {
        this.database = database;
        this.collection = collection;
        this.filter = filter || {};
        this.queryPlanner = queryPlanner;
        this.scatterGather = scatterGather;
        this.connectionManager = connectionManager;

        this._sort = null;
        this._skip = 0;
        this._limit = 0;
        this._projection = null;

        this._bufferedDocs = null;
        this._cursorIndex = 0;
    }

    sort(sortSpec) {
        this._sort = sortSpec;
        return this;
    }

    skip(count) {
        this._skip = Math.max(0, parseInt(count, 10) || 0);
        return this;
    }

    limit(count) {
        this._limit = Math.max(0, parseInt(count, 10) || 0);
        return this;
    }

    project(projection) {
        this._projection = projection;
        return this;
    }

    async _execute() {
        if (this._bufferedDocs !== null) {
            return this._bufferedDocs;
        }

        const plan = this.queryPlanner.planFind(this.filter, {
            sort: this._sort,
            skip: this._skip,
            limit: this._limit,
            projection: this._projection
        });

        if (plan.type === "DIRECT_SINGLE") {
            const db = this.connectionManager.getDb(plan.targetShardId, this.database);
            let cursor = db.collection(this.collection).find(plan.filter);

            if (plan.shardOptions.sort) cursor = cursor.sort(plan.shardOptions.sort);
            if (plan.shardOptions.skip) cursor = cursor.skip(plan.shardOptions.skip);
            if (plan.shardOptions.limit) cursor = cursor.limit(plan.shardOptions.limit);
            if (plan.shardOptions.projection) cursor = cursor.project(plan.shardOptions.projection);

            this._bufferedDocs = await cursor.toArray();
            return this._bufferedDocs;
        }

        if (plan.type === "DIRECT_MULTI") {
            const shardResults = await this.scatterGather.executeAcrossShards(
                plan.targetShards,
                async (shardId) => {
                    const task = plan.shardTasks.find(t => t.shardId === shardId);
                    if (!task) return [];

                    const db = this.connectionManager.getDb(shardId, this.database);
                    let cursor = db.collection(this.collection).find(task.filter);

                    if (task.options.sort) cursor = cursor.sort(task.options.sort);
                    if (task.options.limit) cursor = cursor.limit(task.options.limit);
                    if (task.options.projection) cursor = cursor.project(task.options.projection);

                    return await cursor.toArray();
                }
            );

            this._bufferedDocs = PaginationEngine.paginate(shardResults, plan.mergePlan);
            return this._bufferedDocs;
        }

        // SCATTER_GATHER
        const shardResults = await this.scatterGather.executeAcrossShards(
            plan.targetShards,
            async (shardId) => {
                const db = this.connectionManager.getDb(shardId, this.database);
                let cursor = db.collection(this.collection).find(plan.filter);

                if (plan.shardOptions.sort) cursor = cursor.sort(plan.shardOptions.sort);
                if (plan.shardOptions.limit) cursor = cursor.limit(plan.shardOptions.limit);
                if (plan.shardOptions.projection) cursor = cursor.project(plan.shardOptions.projection);

                return await cursor.toArray();
            }
        );

        this._bufferedDocs = PaginationEngine.paginate(shardResults, plan.mergePlan);
        return this._bufferedDocs;
    }

    async toArray() {
        return await this._execute();
    }

    async next() {
        const docs = await this._execute();
        if (this._cursorIndex < docs.length) {
            return docs[this._cursorIndex++];
        }
        return null;
    }

    async hasNext() {
        const docs = await this._execute();
        return this._cursorIndex < docs.length;
    }

    async forEach(callback) {
        const docs = await this._execute();
        for (let i = 0; i < docs.length; i++) {
            await callback(docs[i], i);
        }
    }

    async close() {
        this._bufferedDocs = null;
        this._cursorIndex = 0;
    }
}

/**
 * Find operations coordinator.
 */
export class FindOperations {
    constructor({ connectionManager, router, queryPlanner, scatterGather, shardRegistry } = {}) {
        this.connectionManager = connectionManager;
        this.router = router;
        this.queryPlanner = queryPlanner;
        this.scatterGather = scatterGather;
        this.shardRegistry = shardRegistry;
    }

    find(database, collection, filter = {}, options = {}) {
        const cursor = new ShardedCursor({
            database,
            collection,
            filter,
            queryPlanner: this.queryPlanner,
            scatterGather: this.scatterGather,
            connectionManager: this.connectionManager
        });

        if (options.sort) cursor.sort(options.sort);
        if (options.skip) cursor.skip(options.skip);
        if (options.limit) cursor.limit(options.limit);
        if (options.projection) cursor.project(options.projection);

        return cursor;
    }

    async findOne(database, collection, filter = {}, options = {}) {
        const cursor = this.find(database, collection, filter, { ...options, limit: 1 });
        const list = await cursor.toArray();
        return list.length > 0 ? list[0] : null;
    }

    async countDocuments(database, collection, filter = {}, options = {}) {
        const route = this.router.routeFilter(filter);

        if (route.type === "DIRECT_SINGLE") {
            const db = this.connectionManager.getDb(route.shardId, database);
            return await db.collection(collection).countDocuments(filter, options);
        }

        const targetShards = route.type === "DIRECT_MULTI"
            ? Array.from(route.shardMap.keys())
            : this.shardRegistry.getActiveShards().map(s => s.id);

        const counts = await this.scatterGather.executeAcrossShards(
            targetShards,
            async (shardId) => {
                const db = this.connectionManager.getDb(shardId, database);
                const shardFilter = route.type === "DIRECT_MULTI"
                    ? { ...filter, _id: { $in: route.shardMap.get(shardId) } }
                    : filter;
                return await db.collection(collection).countDocuments(shardFilter, options);
            }
        );

        return counts.reduce((acc, c) => acc + c, 0);
    }

    async estimatedDocumentCount(database, collection, options = {}) {
        const activeShards = this.shardRegistry.getActiveShards().map(s => s.id);
        const counts = await this.scatterGather.executeAcrossShards(
            activeShards,
            async (shardId) => {
                const db = this.connectionManager.getDb(shardId, database);
                return await db.collection(collection).estimatedDocumentCount(options);
            }
        );
        return counts.reduce((acc, c) => acc + c, 0);
    }

    async distinct(database, collection, key, filter = {}, options = {}) {
        const route = this.router.routeFilter(filter);

        if (route.type === "DIRECT_SINGLE") {
            const db = this.connectionManager.getDb(route.shardId, database);
            return await db.collection(collection).distinct(key, filter, options);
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
                return await db.collection(collection).distinct(key, shardFilter, options);
            }
        );

        const set = new Set();
        for (const list of results) {
            for (const val of list) {
                set.add(val);
            }
        }
        return Array.from(set);
    }
}
