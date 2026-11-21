import { MongoClient as NativeMongoClient, Db, Collection, ObjectId, Binary, Long, Decimal128 } from "mongodb";

/**
 * Standard supported types for developer-controlled _id
 */
export type SupportedId = string | number | bigint | ObjectId | Binary | Long | Decimal128 | Date | Record<string, any>;

/**
 * Document type requiring developer-controlled _id
 */
export type ShardedDocument<TId = SupportedId> = {
    _id: TId;
    [key: string]: any;
};

/**
 * Result returned by insertOne operation
 */
export interface InsertOneResult<TId = SupportedId> {
    acknowledged: boolean;
    insertedId: TId;
}

/**
 * Result returned by insertMany operation preserving index mapping
 */
export interface InsertManyResult<TId = SupportedId> {
    acknowledged: boolean;
    insertedCount: number;
    insertedIds: Record<number, TId>;
}

/**
 * Result returned by update operations
 */
export interface UpdateResult {
    acknowledged: boolean;
    matchedCount: number;
    modifiedCount: number;
    upsertedId: any | null;
    upsertedCount: number;
}

/**
 * Result returned by delete operations
 */
export interface DeleteResult {
    acknowledged: boolean;
    deletedCount: number;
}

/**
 * Configuration options for an individual physical shard
 */
export interface ShardConfig {
    id: string;
    uri: string;
    dbPrefix?: string;
    maxStorageBytes?: number;
}

/**
 * Capacity thresholds
 */
export interface CapacityThresholds {
    normal?: number;
    warning?: number;
    critical?: number;
    full?: number;
}

/**
 * Configuration options for MongoClient
 */
export interface MongoShardClientOptions {
    shards: (string | ShardConfig)[];
    metadataUri?: string | null;
    metadataDbName?: string;
    totalBuckets?: number;
    hashAlgorithm?: string;
    capacityThresholds?: CapacityThresholds;
    healthCheckIntervalMs?: number;
    capacityCheckIntervalMs?: number;
    concurrency?: {
        maxParallelQueries?: number;
        batchSize?: number;
    };
    migration?: {
        batchSize?: number;
        verifyData?: boolean;
        autoMigrateOnCapacity?: boolean;
    };
    retry?: {
        maxRetries?: number;
        initialDelayMs?: number;
        maxDelayMs?: number;
        backoffFactor?: number;
        jitter?: boolean;
    };
    logger?: {
        debug(message: string, meta?: any): void;
        info(message: string, meta?: any): void;
        warn(message: string, meta?: any): void;
        error(message: string, meta?: any): void;
    };
}

/**
 * ShardedCursor providing fluent query chaining and execution
 */
export class ShardedCursor<TSchema extends ShardedDocument = ShardedDocument> {
    sort(sortSpec: Record<string, 1 | -1 | "asc" | "desc">): this;
    skip(count: number): this;
    limit(count: number): this;
    project<T = TSchema>(projection: Record<string, any>): ShardedCursor<T & ShardedDocument>;
    toArray(): Promise<TSchema[]>;
    next(): Promise<TSchema | null>;
    hasNext(): Promise<boolean>;
    forEach(callback: (doc: TSchema, index: number) => void | Promise<void>): Promise<void>;
    close(): Promise<void>;
}

/**
 * ShardedCollection exposing standard MongoDB operations over distributed physical shards
 */
export class ShardedCollection<TSchema extends ShardedDocument = ShardedDocument> {
    readonly database: string;
    readonly collection: string;
    readonly client: MongoClient;

    insertOne(doc: TSchema, options?: any): Promise<InsertOneResult<TSchema["_id"]>>;
    insertMany(docs: TSchema[], options?: any): Promise<InsertManyResult<TSchema["_id"]>>;

    find(filter?: any, options?: any): ShardedCursor<TSchema>;
    findOne(filter?: any, options?: any): Promise<TSchema | null>;

    countDocuments(filter?: any, options?: any): Promise<number>;
    estimatedDocumentCount(options?: any): Promise<number>;
    distinct<T = any>(key: string, filter?: any, options?: any): Promise<T[]>;

    updateOne(filter: any, update: any, options?: any): Promise<UpdateResult>;
    updateMany(filter: any, update: any, options?: any): Promise<UpdateResult>;
    replaceOne(filter: any, replacement: TSchema, options?: any): Promise<UpdateResult>;

    findOneAndUpdate(filter: any, update: any, options?: any): Promise<TSchema | null>;
    findOneAndReplace(filter: any, replacement: TSchema, options?: any): Promise<TSchema | null>;

    deleteOne(filter: any, options?: any): Promise<DeleteResult>;
    deleteMany(filter: any, options?: any): Promise<DeleteResult>;
    findOneAndDelete(filter: any, options?: any): Promise<TSchema | null>;

    aggregate<TResult = any>(pipeline: any[], options?: any): Promise<TResult[]>;

    createIndex(keys: any, options?: any): Promise<string>;
    createIndexes(indexSpecs: any[], options?: any): Promise<string[]>;
    listIndexes(): Promise<any[]>;
    dropIndex(indexName: string, options?: any): Promise<boolean>;
}

/**
 * ShardedDatabase exposing collection access and multi-shard database commands
 */
export class ShardedDatabase {
    readonly database: string;
    readonly client: MongoClient;

    collection<TSchema extends ShardedDocument = ShardedDocument>(collectionName: string): ShardedCollection<TSchema>;
    dropDatabase(): Promise<boolean>;
    listCollections(filter?: any, options?: any): Promise<{ toArray(): Promise<any[]> }>;
}

/**
 * Primary MongoClient for automatic multi-database MongoDB sharding
 */
export class MongoClient {
    constructor(options: MongoShardClientOptions);

    connect(): Promise<this>;
    db(database: string): ShardedDatabase;
    db(database: string, shardName: string): Db;
    getShard(name: string): NativeMongoClient;
    getShardNames(): string[];
    rebalance(database?: string, collection?: string): Promise<void>;
    addShard(shardConfig: ShardConfig): Promise<any>;
    close(): Promise<void>;
}

/**
 * Backward compatibility alias for MongoClient
 */
export const MongoShard: typeof MongoClient;

// Error classes
export class MongoShardError extends Error {
    details: any;
    timestamp: Date;
}
export class MissingIdError extends MongoShardError {}
export class InvalidIdError extends MongoShardError {}
export class DuplicateIdError extends MongoShardError {}
export class CapacityError extends MongoShardError {}
export class ShardUnavailableError extends MongoShardError {}
export class MigrationError extends MongoShardError {}
export class MetadataError extends MongoShardError {}
export class UnsupportedOperationError extends MongoShardError {}
export class PartialFailureError extends MongoShardError {}
export class CircuitBreakerError extends MongoShardError {}

// Utilities
export function validateId(id: any): any;
export function validateDocument<T extends ShardedDocument>(doc: T): T;
export function validateDocuments<T extends ShardedDocument>(docs: T[]): T[];
export function retryWithBackoff<T>(fn: (attempt: number) => Promise<T>, options?: any): Promise<T>;
export function maskUri(uri: string): string;

export class Logger {
    constructor(options?: any);
    debug(message: string, meta?: any): void;
    info(message: string, meta?: any): void;
    warn(message: string, meta?: any): void;
    error(message: string, meta?: any): void;
}
export const defaultLogger: Logger;
