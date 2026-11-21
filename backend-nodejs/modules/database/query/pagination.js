import { ResultMerger } from "./result-merger.js";

/**
 * Global Pagination Engine providing offset-based pushdown and cursor-based pagination.
 */
export class PaginationEngine {
    /**
     * Calculates pushdown parameters for individual shards.
     * When global pagination requires skip=S and limit=L,
     * each shard must return up to (S + L) sorted documents.
     */
    static calculateShardPushdown({ skip = 0, limit = 0 } = {}) {
        const safeSkip = Math.max(0, parseInt(skip, 10) || 0);
        const safeLimit = Math.max(0, parseInt(limit, 10) || 0);

        let perShardFetchLimit = 0;
        if (safeLimit > 0) {
            perShardFetchLimit = safeSkip + safeLimit;
        }

        return {
            perShardSkip: 0, // Never push skip down to individual shards!
            perShardLimit: perShardFetchLimit,
            globalSkip: safeSkip,
            globalLimit: safeLimit
        };
    }

    /**
     * Slices and merges pre-fetched shard results into the exact requested global page.
     */
    static paginate(shardResults, { sort = null, skip = 0, limit = 0 } = {}) {
        const params = this.calculateShardPushdown({ skip, limit });
        return ResultMerger.merge(shardResults, {
            sort,
            skip: params.globalSkip,
            limit: params.globalLimit
        });
    }

    /**
     * Builds cursor-based pagination filter for large datasets.
     * Example: Keyset pagination on (createdAt, _id)
     */
    static buildKeysetFilter(baseFilter = {}, { sortField = "_id", direction = 1, lastValue = null, lastId = null } = {}) {
        if (lastValue === null && lastId === null) {
            return baseFilter;
        }

        const op = direction === 1 ? "$gt" : "$lt";

        if (sortField === "_id") {
            return {
                ...baseFilter,
                _id: { [op]: lastId }
            };
        }

        return {
            ...baseFilter,
            $or: [
                { [sortField]: { [op]: lastValue } },
                {
                    [sortField]: lastValue,
                    _id: { [op]: lastId }
                }
            ]
        };
    }
}
