/**
 * Custom error hierarchy for MongoShard automatic sharding client.
 */

export class MongoShardError extends Error {
    constructor(message, details = {}) {
        super(message);
        this.name = this.constructor.name;
        this.details = details;
        this.timestamp = new Date();
        if (Error.captureStackTrace) {
            Error.captureStackTrace(this, this.constructor);
        }
    }
}

export class MissingIdError extends MongoShardError {
    constructor(message = "Document must have a developer-provided '_id' field") {
        super(message, { code: "MISSING_ID" });
    }
}

export class InvalidIdError extends MongoShardError {
    constructor(message = "Invalid '_id' type or value provided", details = {}) {
        super(message, { code: "INVALID_ID", ...details });
    }
}

export class DuplicateIdError extends MongoShardError {
    constructor(id, shardId, originalError = null) {
        super(`Duplicate key error: document with _id '${id}' already exists on shard '${shardId}'`, {
            code: "DUPLICATE_ID",
            id,
            shardId,
            originalError: originalError ? originalError.message : null
        });
    }
}

export class CapacityError extends MongoShardError {
    constructor(message = "All available database shards have reached maximum capacity", details = {}) {
        super(message, { code: "CAPACITY_EXCEEDED", ...details });
    }
}

export class ShardUnavailableError extends MongoShardError {
    constructor(shardId, message = `Shard '${shardId}' is unavailable or unreachable`, details = {}) {
        super(message, { code: "SHARD_UNAVAILABLE", shardId, ...details });
    }
}

export class MigrationError extends MongoShardError {
    constructor(migrationId, message, details = {}) {
        super(`Migration [${migrationId}] failed: ${message}`, {
            code: "MIGRATION_FAILED",
            migrationId,
            ...details
        });
    }
}

export class MetadataError extends MongoShardError {
    constructor(message, details = {}) {
        super(message, { code: "METADATA_ERROR", ...details });
    }
}

export class UnsupportedOperationError extends MongoShardError {
    constructor(feature, message = `Operation '${feature}' is not supported across distributed shards`) {
        super(message, { code: "UNSUPPORTED_OPERATION", feature });
    }
}

export class PartialFailureError extends MongoShardError {
    constructor(message, { successful = [], failed = [], errors = [] } = {}) {
        super(message, {
            code: "PARTIAL_FAILURE",
            successful,
            failed,
            errors
        });
    }
}

export class CircuitBreakerError extends MongoShardError {
    constructor(shardId) {
        super(`Circuit breaker is OPEN for shard '${shardId}'. Requests temporarily halted to protect database.`, {
            code: "CIRCUIT_BREAKER_OPEN",
            shardId
        });
    }
}
