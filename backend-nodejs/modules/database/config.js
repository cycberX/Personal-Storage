/**
 * Default configuration and configuration normalizer for MongoShard.
 */

export const DEFAULT_CONFIG = {
    // Virtual Bucket Configuration
    totalBuckets: 1024,
    hashAlgorithm: "sha256",

    // Dedicated Metadata Database Configuration
    metadataDbName: "__shard_metadata",

    // Capacity & Health Monitoring Thresholds
    capacityThresholds: {
        normal: 0.70,   // Below 70% is healthy
        warning: 0.70,  // 70% - 85% triggers warning
        critical: 0.85, // 85% - 95% triggers critical / rebalancing alerts
        full: 0.95      // >= 95% refuses new bucket allocations and raises errors
    },

    // Background Check Intervals (milliseconds)
    healthCheckIntervalMs: 15000,
    capacityCheckIntervalMs: 30000,

    // Concurrency & Pagination
    concurrency: {
        maxParallelQueries: 10,
        batchSize: 1000
    },

    // Migration Settings
    migration: {
        batchSize: 500,
        verifyData: true,
        autoMigrateOnCapacity: false
    },

    // Retry & Resilience
    retry: {
        maxRetries: 3,
        initialDelayMs: 100,
        maxDelayMs: 2000,
        backoffFactor: 2,
        jitter: true
    },

    // Circuit Breaker Defaults
    circuitBreaker: {
        failureThreshold: 5,
        successThreshold: 2,
        resetTimeoutMs: 10000
    }
};

/**
 * Merges user options with default configuration.
 */
export function buildConfig(userOptions = {}) {
    const config = {
        ...DEFAULT_CONFIG,
        ...userOptions,
        capacityThresholds: {
            ...DEFAULT_CONFIG.capacityThresholds,
            ...(userOptions.capacityThresholds || {})
        },
        concurrency: {
            ...DEFAULT_CONFIG.concurrency,
            ...(userOptions.concurrency || {})
        },
        migration: {
            ...DEFAULT_CONFIG.migration,
            ...(userOptions.migration || {})
        },
        retry: {
            ...DEFAULT_CONFIG.retry,
            ...(userOptions.retry || {})
        },
        circuitBreaker: {
            ...DEFAULT_CONFIG.circuitBreaker,
            ...(userOptions.circuitBreaker || {})
        }
    };

    if (config.totalBuckets < 1 || !Number.isInteger(config.totalBuckets)) {
        throw new Error("totalBuckets must be a positive integer (e.g. 1024)");
    }

    return config;
}
