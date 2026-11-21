import { MongoClient } from "mongodb";
import { ShardUnavailableError } from "../utils/errors.js";
import { defaultLogger, maskUri } from "../utils/logger.js";
import { CircuitBreaker } from "../utils/retry.js";

/**
 * Manages MongoClient connections, pooling, circuit breakers,
 * and database resolutions across physical shards.
 */
export class ConnectionManager {
    constructor({ mongoClientOptions = {}, logger = defaultLogger, circuitBreakerOptions = {} } = {}) {
        this.mongoClientOptions = {
            maxPoolSize: 50,
            minPoolSize: 5,
            serverSelectionTimeoutMS: 5000,
            connectTimeoutMS: 10000,
            ...mongoClientOptions
        };
        this.logger = logger;
        this.circuitBreakerOptions = circuitBreakerOptions;

        // Map of shardId -> { id, uri, client, dbPrefix, circuitBreaker, status }
        this.connections = new Map();
        this.metadataClient = null;
        this.metadataUri = null;
        this.connected = false;
    }

    /**
     * Registers a shard configuration without connecting yet.
     */
    registerShard({ id, uri, dbPrefix = "" }) {
        if (!id || typeof id !== "string") {
            throw new Error("Shard id must be a non-empty string");
        }
        if (!uri || typeof uri !== "string") {
            throw new Error(`Shard '${id}' must have a valid URI string`);
        }

        if (this.connections.has(id)) {
            return this.connections.get(id);
        }

        const client = new MongoClient(uri, this.mongoClientOptions);
        const breaker = new CircuitBreaker({
            shardId: id,
            ...this.circuitBreakerOptions
        });

        const entry = {
            id,
            uri,
            dbPrefix: dbPrefix || "",
            client,
            circuitBreaker: breaker,
            status: "disconnected"
        };

        this.connections.set(id, entry);
        return entry;
    }

    /**
     * Sets the dedicated metadata connection URI.
     */
    setMetadataUri(uri) {
        this.metadataUri = uri;
        if (uri) {
            this.metadataClient = new MongoClient(uri, this.mongoClientOptions);
        }
    }

    /**
     * Connects to all registered shards and metadata DB.
     */
    async connectAll() {
        if (this.connected) return;

        const tasks = [];

        // Connect metadata client if configured
        if (this.metadataClient) {
            tasks.push(
                this.metadataClient.connect()
                    .then(() => {
                        this.logger.info("Connected to metadata database", { uri: maskUri(this.metadataUri) });
                    })
                    .catch(err => {
                        this.logger.error("Failed to connect to metadata database", { error: err.message });
                        throw err;
                    })
            );
        }

        // Connect each physical shard
        for (const [id, entry] of this.connections.entries()) {
            tasks.push(
                entry.client.connect()
                    .then(() => {
                        entry.status = "connected";
                        this.logger.info(`Connected to shard '${id}'`, { uri: maskUri(entry.uri) });
                    })
                    .catch(err => {
                        entry.status = "error";
                        this.logger.error(`Failed to connect to shard '${id}'`, { error: err.message });
                        throw err;
                    })
            );
        }

        const results = await Promise.allSettled(tasks);
        const failures = results.filter(r => r.status === "rejected");

        if (failures.length > 0) {
            await this.closeAll();
            throw new Error(`Connection failed for ${failures.length} database target(s): ${failures.map(f => f.reason.message).join("; ")}`);
        }

        this.connected = true;
    }

    /**
     * Retrieves the raw MongoClient for a shard.
     */
    getConnection(shardId) {
        const entry = this.connections.get(shardId);
        if (!entry) {
            throw new ShardUnavailableError(shardId, `Shard '${shardId}' is not registered`);
        }
        if (entry.status !== "connected") {
            throw new ShardUnavailableError(shardId, `Shard '${shardId}' is currently ${entry.status}`);
        }
        return entry.client;
    }

    /**
     * Resolves the target database on a shard, applying any shard-specific prefix.
     */
    getDb(shardId, dbName) {
        const entry = this.connections.get(shardId);
        if (!entry) {
            throw new ShardUnavailableError(shardId, `Shard '${shardId}' not found`);
        }
        const client = this.getConnection(shardId);
        const targetDbName = entry.dbPrefix ? `${entry.dbPrefix}${dbName}` : dbName;
        return client.db(targetDbName);
    }

    /**
     * Gets the metadata database instance.
     */
    getMetadataDb(metadataDbName = "__shard_metadata") {
        if (this.metadataClient) {
            return this.metadataClient.db(metadataDbName);
        }
        // Fallback to the first shard database if metadataUri was not provided
        const firstEntry = this.connections.values().next().value;
        if (!firstEntry) {
            throw new Error("No database connections available for metadata storage");
        }
        return firstEntry.client.db(metadataDbName);
    }

    /**
     * Executes an operation on a shard through its circuit breaker.
     */
    async executeOnShard(shardId, fn) {
        const entry = this.connections.get(shardId);
        if (!entry) {
            throw new ShardUnavailableError(shardId, `Shard '${shardId}' not found`);
        }
        return entry.circuitBreaker.execute(async () => {
            return await fn(this.getConnection(shardId), entry);
        });
    }

    /**
     * Pings all shards to verify connectivity.
     */
    async pingAll() {
        const health = {};
        for (const [id, entry] of this.connections.entries()) {
            const start = Date.now();
            try {
                await entry.client.db("admin").command({ ping: 1 });
                health[id] = {
                    isAlive: true,
                    latencyMs: Date.now() - start,
                    error: null
                };
            } catch (err) {
                health[id] = {
                    isAlive: false,
                    latencyMs: Date.now() - start,
                    error: err.message
                };
            }
        }
        return health;
    }

    /**
     * Gracefully closes all connections.
     */
    async closeAll() {
        const closeTasks = [];

        if (this.metadataClient) {
            closeTasks.push(this.metadataClient.close().catch(() => {}));
            this.metadataClient = null;
        }

        for (const entry of this.connections.values()) {
            closeTasks.push(entry.client.close().catch(() => {}));
            entry.status = "disconnected";
        }

        await Promise.allSettled(closeTasks);
        this.connected = false;
        this.logger.info("All shard database connections closed");
    }
}
