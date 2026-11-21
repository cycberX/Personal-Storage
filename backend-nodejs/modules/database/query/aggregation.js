import { UnsupportedOperationError } from "../utils/errors.js";
import { ResultMerger } from "./result-merger.js";
import { defaultLogger } from "../utils/logger.js";

/**
 * Distributed Aggregation Planner & Executor across physical shards.
 */
export class DistributedAggregationEngine {
    constructor({ connectionManager, router, shardRegistry, scatterGather, logger = defaultLogger } = {}) {
        this.connectionManager = connectionManager;
        this.router = router;
        this.shardRegistry = shardRegistry;
        this.scatterGather = scatterGather;
        this.logger = logger;
    }

    /**
     * Executes a distributed aggregation pipeline.
     */
    async aggregate(database, collection, pipeline = [], options = {}) {
        if (!Array.isArray(pipeline) || pipeline.length === 0) {
            return [];
        }

        // Validate stages
        const supportedStages = new Set(["$match", "$project", "$sort", "$skip", "$limit", "$group", "$count", "$unwind"]);
        for (const stage of pipeline) {
            const opName = Object.keys(stage)[0];
            if (!supportedStages.has(opName)) {
                throw new UnsupportedOperationError(opName, `Aggregation stage '${opName}' is not supported in distributed execution mode`);
            }
        }

        // Check if the first stage is a direct-routable $match on _id
        const firstStage = pipeline[0];
        let targetShardIds = this.shardRegistry.getActiveShards().map(s => s.id);

        if (firstStage && firstStage.$match) {
            const route = this.router.routeFilter(firstStage.$match);
            if (route.type === "DIRECT_SINGLE") {
                targetShardIds = [route.shardId];
            } else if (route.type === "DIRECT_MULTI") {
                targetShardIds = Array.from(route.shardMap.keys());
            }
        }

        // If targeted to a single shard, execute directly on that shard
        if (targetShardIds.length === 1) {
            const shardId = targetShardIds[0];
            const db = this.connectionManager.getDb(shardId, database);
            return await db.collection(collection).aggregate(pipeline, options).toArray();
        }

        // Multi-shard execution:
        // Handle special multi-shard stages
        const hasGroup = pipeline.some(s => s.$group);
        const hasCount = pipeline.some(s => s.$count);

        if (hasCount) {
            return await this._executeDistributedCount(database, collection, targetShardIds, pipeline, options);
        }

        if (hasGroup) {
            return await this._executeDistributedGroup(database, collection, targetShardIds, pipeline, options);
        }

        // For standard pipelines ($match, $project, $sort, $limit, $skip, $unwind)
        return await this._executeStandardPipeline(database, collection, targetShardIds, pipeline, options);
    }

    /**
     * Handles distributed $count stage.
     */
    async _executeDistributedCount(database, collection, shardIds, pipeline, options) {
        const countStage = pipeline.find(s => s.$count);
        const countFieldName = countStage.$count;

        // Run pipeline on all shards
        const shardOutputs = await this.scatterGather.executeAcrossShards(
            shardIds,
            async (shardId) => {
                const db = this.connectionManager.getDb(shardId, database);
                return await db.collection(collection).aggregate(pipeline, options).toArray();
            }
        );

        let total = 0;
        for (const list of shardOutputs) {
            if (list.length > 0 && typeof list[0][countFieldName] === "number") {
                total += list[0][countFieldName];
            }
        }

        return [{ [countFieldName]: total }];
    }

    /**
     * Handles distributed $group stage by combining intermediate shard aggregations.
     */
    async _executeDistributedGroup(database, collection, shardIds, pipeline, options) {
        // Find group stage
        const groupIndex = pipeline.findIndex(s => s.$group);
        const preGroupPipeline = pipeline.slice(0, groupIndex + 1);
        const postGroupStages = pipeline.slice(groupIndex + 1);

        // Run up to $group on each shard
        const shardOutputs = await this.scatterGather.executeAcrossShards(
            shardIds,
            async (shardId) => {
                const db = this.connectionManager.getDb(shardId, database);
                return await db.collection(collection).aggregate(preGroupPipeline, options).toArray();
            }
        );

        // Merge group results across shards in-memory
        const groupStage = pipeline[groupIndex].$group;
        const groupKey = groupStage._id;
        const accumulatorFields = Object.keys(groupStage).filter(k => k !== "_id");

        const mergedMap = new Map();

        for (const shardList of shardOutputs) {
            for (const item of shardList) {
                const idVal = item._id;
                const idKey = typeof idVal === "object" && idVal !== null ? JSON.stringify(idVal) : String(idVal);

                if (!mergedMap.has(idKey)) {
                    mergedMap.set(idKey, { ...item });
                } else {
                    const existing = mergedMap.get(idKey);
                    // Combine accumulators
                    for (const field of accumulatorFields) {
                        const accSpec = groupStage[field];
                        if (accSpec.$sum !== undefined) {
                            existing[field] = (existing[field] || 0) + (item[field] || 0);
                        } else if (accSpec.$min !== undefined) {
                            existing[field] = Math.min(existing[field], item[field]);
                        } else if (accSpec.$max !== undefined) {
                            existing[field] = Math.max(existing[field], item[field]);
                        } else if (accSpec.$push !== undefined) {
                            existing[field] = [].concat(existing[field] || [], item[field] || []);
                        }
                    }
                }
            }
        }

        let combined = Array.from(mergedMap.values());

        // Apply any post-group stages (e.g. $sort, $limit, $skip)
        for (const stage of postGroupStages) {
            if (stage.$sort) {
                combined = ResultMerger.merge([combined], { sort: stage.$sort });
            }
            if (stage.$skip) {
                combined = combined.slice(stage.$skip);
            }
            if (stage.$limit) {
                combined = combined.slice(0, stage.$limit);
            }
        }

        return combined;
    }

    /**
     * Handles pipelines composed of $match, $project, $sort, $skip, $limit.
     */
    async _executeStandardPipeline(database, collection, shardIds, pipeline, options) {
        const sortStage = pipeline.find(s => s.$sort);
        const skipStage = pipeline.find(s => s.$skip);
        const limitStage = pipeline.find(s => s.$limit);

        const sort = sortStage ? sortStage.$sort : null;
        const skip = skipStage ? skipStage.$skip : 0;
        const limit = limitStage ? limitStage.$limit : 0;

        const shardOutputs = await this.scatterGather.executeAcrossShards(
            shardIds,
            async (shardId) => {
                const db = this.connectionManager.getDb(shardId, database);
                return await db.collection(collection).aggregate(pipeline, options).toArray();
            }
        );

        return ResultMerger.merge(shardOutputs, { sort, skip, limit });
    }
}
