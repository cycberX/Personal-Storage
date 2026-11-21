import { PaginationEngine } from "./pagination.js";

/**
 * Plans and optimizes distributed query execution across physical shards.
 */
export class QueryPlanner {
    constructor({ router, shardRegistry } = {}) {
        this.router = router;
        this.shardRegistry = shardRegistry;
    }

    /**
     * Builds an execution plan for a find() operation.
     */
    planFind(filter = {}, { sort = null, skip = 0, limit = 0, projection = null } = {}) {
        const route = this.router.routeFilter(filter);
        const pagination = PaginationEngine.calculateShardPushdown({ skip, limit });

        const baseShardOptions = {};
        if (sort) baseShardOptions.sort = sort;
        if (pagination.perShardLimit > 0) baseShardOptions.limit = pagination.perShardLimit;
        if (projection) baseShardOptions.projection = projection;

        if (route.type === "DIRECT_SINGLE") {
            return {
                type: "DIRECT_SINGLE",
                targetShardId: route.shardId,
                targetShards: [route.shardId],
                filter: route.filter,
                shardOptions: {
                    ...baseShardOptions,
                    skip: pagination.globalSkip,
                    limit: pagination.globalLimit
                },
                requiresGlobalMerge: false
            };
        }

        if (route.type === "DIRECT_MULTI") {
            // route.shardMap: Map<shardId, Array<id>>
            const shardTasks = [];
            for (const [shardId, ids] of route.shardMap.entries()) {
                const shardFilter = {
                    ...filter,
                    _id: ids.length === 1 ? ids[0] : { $in: ids }
                };
                shardTasks.push({
                    shardId,
                    filter: shardFilter,
                    options: baseShardOptions
                });
            }

            return {
                type: "DIRECT_MULTI",
                targetShards: Array.from(route.shardMap.keys()),
                shardTasks,
                requiresGlobalMerge: true,
                mergePlan: {
                    sort,
                    skip: pagination.globalSkip,
                    limit: pagination.globalLimit
                }
            };
        }

        // SCATTER_GATHER
        const activeShardIds = this.shardRegistry.getActiveShards().map(s => s.id);
        return {
            type: "SCATTER_GATHER",
            targetShards: activeShardIds,
            filter,
            shardOptions: baseShardOptions,
            requiresGlobalMerge: true,
            mergePlan: {
                sort,
                skip: pagination.globalSkip,
                limit: pagination.globalLimit
            }
        };
    }
}
