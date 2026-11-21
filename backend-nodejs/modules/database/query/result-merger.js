import { createDocumentComparator } from "./global-sort.js";

/**
 * ResultMerger handles k-way streaming merge, deduplication, global sorting,
 * skip, and limit across multiple physical shard results.
 */
export class ResultMerger {
    /**
     * Merges multiple arrays of documents (each pre-sorted per shard)
     * using a priority-based k-way merge.
     */
    static kWayMerge(shardResults, sortSpec = {}, options = {}) {
        const { skip = 0, limit = 0 } = options;
        const comparator = createDocumentComparator(sortSpec);

        // Filter out empty arrays
        const queues = shardResults
            .map(arr => [...arr])
            .filter(arr => arr.length > 0);

        const seenIds = new Set();
        const merged = [];
        let skipped = 0;

        while (queues.length > 0) {
            // Find the queue whose head document is the smallest according to comparator
            let bestQueueIdx = 0;
            let bestDoc = queues[0][0];

            for (let i = 1; i < queues.length; i++) {
                const candidateDoc = queues[i][0];
                if (comparator(candidateDoc, bestDoc) < 0) {
                    bestDoc = candidateDoc;
                    bestQueueIdx = i;
                }
            }

            // Pop head document from the best queue
            const doc = queues[bestQueueIdx].shift();
            if (queues[bestQueueIdx].length === 0) {
                queues.splice(bestQueueIdx, 1);
            }

            // Deduplicate by _id string representation
            const idKey = doc._id && doc._id.toHexString ? doc._id.toHexString() : String(doc._id);
            if (seenIds.has(idKey)) {
                continue;
            }
            seenIds.add(idKey);

            // Handle skip
            if (skipped < skip) {
                skipped++;
                continue;
            }

            merged.push(doc);

            // Handle limit
            if (limit > 0 && merged.length >= limit) {
                break;
            }
        }

        return merged;
    }

    /**
     * Unsorted / simple merge with deduplication, skip, and limit.
     */
    static simpleMerge(shardResults, options = {}) {
        const { skip = 0, limit = 0 } = options;
        const seenIds = new Set();
        const merged = [];
        let skipped = 0;

        for (const list of shardResults) {
            for (const doc of list) {
                const idKey = doc._id && doc._id.toHexString ? doc._id.toHexString() : String(doc._id);
                if (seenIds.has(idKey)) continue;
                seenIds.add(idKey);

                if (skipped < skip) {
                    skipped++;
                    continue;
                }

                merged.push(doc);

                if (limit > 0 && merged.length >= limit) {
                    return merged;
                }
            }
        }

        return merged;
    }

    /**
     * Primary entry point: automatically chooses k-way merge if sortSpec is given.
     */
    static merge(shardResults, { sort = null, skip = 0, limit = 0 } = {}) {
        if (!shardResults || shardResults.length === 0) {
            return [];
        }

        if (sort && Object.keys(sort).length > 0) {
            return this.kWayMerge(shardResults, sort, { skip, limit });
        }

        return this.simpleMerge(shardResults, { skip, limit });
    }
}
