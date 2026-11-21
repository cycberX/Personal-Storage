/**
 * MongoShard: Production-grade Automatic MongoDB Sharding Layer
 */

export { MongoClient, MongoShard, ShardedDatabase, ShardedCollection } from "./client.js";
export { buildConfig, DEFAULT_CONFIG } from "./config.js";

// Core
export { ConnectionManager } from "./core/connection-manager.js";
export { ShardRouter } from "./core/router.js";
export { HashGenerator } from "./core/hash-generator.js";
export { BucketManager } from "./core/bucket-manager.js";
export { MetadataManager } from "./core/metadata-manager.js";
export { ShardRegistry } from "./core/shard-registry.js";

// Sharding
export { HealthMonitor } from "./sharding/health-monitor.js";
export { CapacityManager } from "./sharding/capacity-manager.js";
export { MigrationManager } from "./sharding/migration-manager.js";
export { ShardManager } from "./sharding/shard-manager.js";

// Query
export { QueryPlanner } from "./query/query-planner.js";
export { ScatterGatherEngine } from "./query/scatter-gather.js";
export { ResultMerger } from "./query/result-merger.js";
export { PaginationEngine } from "./query/pagination.js";
export { DistributedAggregationEngine } from "./query/aggregation.js";
export { compareBsonValues, createDocumentComparator, getFieldValue } from "./query/global-sort.js";

// Operations
export { InsertOperations } from "./operations/insert.js";
export { FindOperations, ShardedCursor } from "./operations/find.js";
export { UpdateOperations } from "./operations/update.js";
export { DeleteOperations } from "./operations/delete.js";
export { IndexOperations } from "./operations/indexes.js";

// Utilities & Errors
export {
    MongoShardError,
    MissingIdError,
    InvalidIdError,
    DuplicateIdError,
    CapacityError,
    ShardUnavailableError,
    MigrationError,
    MetadataError,
    UnsupportedOperationError,
    PartialFailureError,
    CircuitBreakerError
} from "./utils/errors.js";

export { validateId, validateDocument, validateDocuments } from "./utils/validation.js";
export { retryWithBackoff, isRetryableError, CircuitBreaker } from "./utils/retry.js";
export { Logger, defaultLogger, maskUri, sanitizeMeta } from "./utils/logger.js";
