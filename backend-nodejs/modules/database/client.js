import { buildConfig } from "./config.js";
import { defaultLogger, maskUri } from "./utils/logger.js";
import { ConnectionManager } from "./core/connection-manager.js";
import { ShardRegistry } from "./core/shard-registry.js";
import { MetadataManager } from "./core/metadata-manager.js";
import { BucketManager } from "./core/bucket-manager.js";
import { HashGenerator } from "./core/hash-generator.js";
import { ShardRouter } from "./core/router.js";
import { HealthMonitor } from "./sharding/health-monitor.js";
import { CapacityManager } from "./sharding/capacity-manager.js";
import { MigrationManager } from "./sharding/migration-manager.js";
import { ShardManager } from "./sharding/shard-manager.js";
import { QueryPlanner } from "./query/query-planner.js";
import { ScatterGatherEngine } from "./query/scatter-gather.js";
import { DistributedAggregationEngine } from "./query/aggregation.js";
import { InsertOperations } from "./operations/insert.js";
import { FindOperations } from "./operations/find.js";
import { UpdateOperations } from "./operations/update.js";
import { DeleteOperations } from "./operations/delete.js";
import { IndexOperations } from "./operations/indexes.js";

/**
 * ShardedCollection implements the MongoDB collection interface over distributed physical shards.
 */
export class ShardedCollection {
    constructor({ database, collection, client }) {
        this.database = database;
        this.collection = collection;
        this.client = client;
    }

    async insertOne(doc, options) {
        return await this.client.insertOps.insertOne(this.database, this.collection, doc, options);
    }

    async insertMany(docs, options) {
        return await this.client.insertOps.insertMany(this.database, this.collection, docs, options);
    }

    find(filter = {}, options = {}) {
        return this.client.findOps.find(this.database, this.collection, filter, options);
    }

    async findOne(filter = {}, options = {}) {
        return await this.client.findOps.findOne(this.database, this.collection, filter, options);
    }

    async countDocuments(filter = {}, options = {}) {
        return await this.client.findOps.countDocuments(this.database, this.collection, filter, options);
    }

    async estimatedDocumentCount(options = {}) {
        return await this.client.findOps.estimatedDocumentCount(this.database, this.collection, options);
    }

    async distinct(key, filter = {}, options = {}) {
        return await this.client.findOps.distinct(this.database, this.collection, key, filter, options);
    }

    async updateOne(filter = {}, update = {}, options = {}) {
        return await this.client.updateOps.updateOne(this.database, this.collection, filter, update, options);
    }

    async updateMany(filter = {}, update = {}, options = {}) {
        return await this.client.updateOps.updateMany(this.database, this.collection, filter, update, options);
    }

    async replaceOne(filter = {}, replacement = {}, options = {}) {
        return await this.client.updateOps.replaceOne(this.database, this.collection, filter, replacement, options);
    }

    async findOneAndUpdate(filter = {}, update = {}, options = {}) {
        return await this.client.updateOps.findOneAndUpdate(this.database, this.collection, filter, update, options);
    }

    async findOneAndReplace(filter = {}, replacement = {}, options = {}) {
        return await this.client.updateOps.findOneAndReplace(this.database, this.collection, filter, replacement, options);
    }

    async deleteOne(filter = {}, options = {}) {
        return await this.client.deleteOps.deleteOne(this.database, this.collection, filter, options);
    }

    async deleteMany(filter = {}, options = {}) {
        return await this.client.deleteOps.deleteMany(this.database, this.collection, filter, options);
    }

    async findOneAndDelete(filter = {}, options = {}) {
        return await this.client.deleteOps.findOneAndDelete(this.database, this.collection, filter, options);
    }

    async aggregate(pipeline = [], options = {}) {
        return await this.client.aggregationEngine.aggregate(this.database, this.collection, pipeline, options);
    }

    async createIndex(keys, options = {}) {
        return await this.client.indexOps.createIndex(this.database, this.collection, keys, options);
    }

    async createIndexes(indexSpecs = [], options = {}) {
        return await this.client.indexOps.createIndexes(this.database, this.collection, indexSpecs, options);
    }

    async listIndexes() {
        return await this.client.indexOps.listIndexes(this.database, this.collection);
    }

    async dropIndex(indexName, options = {}) {
        return await this.client.indexOps.dropIndex(this.database, this.collection, indexName, options);
    }
}

/**
 * ShardedDatabase exposes collection accessors and multi-shard database commands.
 */
export class ShardedDatabase {
    constructor({ database, client }) {
        this.database = database;
        this.client = client;
    }

    collection(collectionName) {
        if (!collectionName || typeof collectionName !== "string") {
            throw new Error("Collection name must be a non-empty string");
        }
        return new ShardedCollection({
            database: this.database,
            collection: collectionName,
            client: this.client
        });
    }

    async dropDatabase() {
        const activeShardIds = this.client.shardRegistry.getActiveShards().map(s => s.id);
        await this.client.scatterGather.executeAcrossShards(
            activeShardIds,
            async (shardId) => {
                const db = this.client.connectionManager.getDb(shardId, this.database);
                return await db.dropDatabase();
            }
        );
        return true;
    }

    async listCollections(filter = {}, options = {}) {
        const activeShardIds = this.client.shardRegistry.getActiveShards().map(s => s.id);
        const results = await this.client.scatterGather.executeAcrossShards(
            activeShardIds,
            async (shardId) => {
                const db = this.client.connectionManager.getDb(shardId, this.database);
                return await db.listCollections(filter, options).toArray();
            }
        );

        const seenNames = new Set();
        const merged = [];
        for (const list of results) {
            for (const col of list) {
                if (!seenNames.has(col.name)) {
                    seenNames.add(col.name);
                    merged.push(col);
                }
            }
        }
        return {
            toArray: async () => merged
        };
    }
}

/**
 * Primary MongoClient for automatic multi-database MongoDB sharding.
 */
export class MongoClient {
    constructor(options = {}) {
        const { shards = [], metadataUri = null, logger = defaultLogger, ...rest } = options;
        this.config = buildConfig(rest);
        this.logger = logger;
        this.connected = false;

        if (!Array.isArray(shards) || shards.length === 0) {
            throw new Error("At least one MongoDB shard configuration or URI is required.");
        }

        // Initialize connection manager
        this.connectionManager = new ConnectionManager({
            circuitBreakerOptions: this.config.circuitBreaker,
            logger: this.logger
        });

        // Set metadata database URI
        if (metadataUri) {
            this.connectionManager.setMetadataUri(metadataUri);
        }

        // Initialize Shard Registry
        this.shardRegistry = new ShardRegistry();

        // Check if multiple shards share identical URI without dbPrefix; auto-assign isolate prefix if so
        const uriCounts = {};
        shards.forEach((s) => {
            const u = typeof s === "string" ? s : s.uri;
            uriCounts[u] = (uriCounts[u] || 0) + 1;
        });

        // Register shards
        shards.forEach((shard, index) => {
            let id, uri, dbPrefix;
            if (typeof shard === "string") {
                id = `shard_${index + 1}`;
                uri = shard;
                // If sharing same host URI, add prefix to isolate test databases
                dbPrefix = uriCounts[uri] > 1 ? `s${index + 1}_` : "";
            } else {
                id = shard.id || `shard_${index + 1}`;
                uri = shard.uri;
                dbPrefix = shard.dbPrefix || (uriCounts[uri] > 1 && !shard.dbPrefix ? `s${index + 1}_` : "");
            }

            this.connectionManager.registerShard({ id, uri, dbPrefix });
            this.shardRegistry.registerShard({ id, uri, dbPrefix });
        });

        // Initialize Core Components
        this.hashGenerator = new HashGenerator({
            totalBuckets: this.config.totalBuckets,
            algorithm: this.config.hashAlgorithm
        });

        this.metadataManager = new MetadataManager({
            connectionManager: this.connectionManager,
            metadataDbName: this.config.metadataDbName,
            logger: this.logger
        });

        this.bucketManager = new BucketManager({
            totalBuckets: this.config.totalBuckets,
            metadataManager: this.metadataManager,
            logger: this.logger
        });

        this.router = new ShardRouter({
            hashGenerator: this.hashGenerator,
            bucketManager: this.bucketManager,
            shardRegistry: this.shardRegistry
        });

        // Initialize Sharding & Background Managers
        this.healthMonitor = new HealthMonitor({
            connectionManager: this.connectionManager,
            shardRegistry: this.shardRegistry,
            intervalMs: this.config.healthCheckIntervalMs,
            logger: this.logger
        });

        this.capacityManager = new CapacityManager({
            connectionManager: this.connectionManager,
            shardRegistry: this.shardRegistry,
            thresholds: this.config.capacityThresholds,
            intervalMs: this.config.capacityCheckIntervalMs,
            logger: this.logger
        });

        this.migrationManager = new MigrationManager({
            connectionManager: this.connectionManager,
            metadataManager: this.metadataManager,
            bucketManager: this.bucketManager,
            hashGenerator: this.hashGenerator,
            shardRegistry: this.shardRegistry,
            batchSize: this.config.migration.batchSize,
            logger: this.logger
        });

        this.shardManager = new ShardManager({
            connectionManager: this.connectionManager,
            shardRegistry: this.shardRegistry,
            metadataManager: this.metadataManager,
            bucketManager: this.bucketManager,
            migrationManager: this.migrationManager,
            logger: this.logger
        });

        // Initialize Query & Operations Engines
        this.scatterGather = new ScatterGatherEngine({
            connectionManager: this.connectionManager,
            maxConcurrency: this.config.concurrency.maxParallelQueries,
            logger: this.logger
        });

        this.queryPlanner = new QueryPlanner({
            router: this.router,
            shardRegistry: this.shardRegistry
        });

        this.aggregationEngine = new DistributedAggregationEngine({
            connectionManager: this.connectionManager,
            router: this.router,
            shardRegistry: this.shardRegistry,
            scatterGather: this.scatterGather,
            logger: this.logger
        });

        this.insertOps = new InsertOperations({
            connectionManager: this.connectionManager,
            router: this.router,
            capacityManager: this.capacityManager,
            retryOptions: this.config.retry,
            logger: this.logger
        });

        this.findOps = new FindOperations({
            connectionManager: this.connectionManager,
            router: this.router,
            queryPlanner: this.queryPlanner,
            scatterGather: this.scatterGather,
            shardRegistry: this.shardRegistry
        });

        this.updateOps = new UpdateOperations({
            connectionManager: this.connectionManager,
            router: this.router,
            scatterGather: this.scatterGather,
            shardRegistry: this.shardRegistry,
            findOps: this.findOps
        });

        this.deleteOps = new DeleteOperations({
            connectionManager: this.connectionManager,
            router: this.router,
            scatterGather: this.scatterGather,
            shardRegistry: this.shardRegistry,
            findOps: this.findOps
        });

        this.indexOps = new IndexOperations({
            connectionManager: this.connectionManager,
            metadataManager: this.metadataManager,
            shardRegistry: this.shardRegistry,
            scatterGather: this.scatterGather,
            logger: this.logger
        });
    }

    /**
     * Connects to all shards and metadata, loads bucket allocations,
     * recovers interrupted migrations, and starts health/capacity monitors.
     */
    async connect() {
        if (this.connected) return this;

        // 1. Establish database connections
        await this.connectionManager.connectAll();

        // 2. Sync shard records to metadata
        await this.metadataManager.syncShards(this.shardRegistry.getAllShards());

        // 3. Load or initialize virtual bucket mappings
        const activeShardIds = this.shardRegistry.getActiveShards().map(s => s.id);
        await this.bucketManager.initialize(activeShardIds);

        // 4. Recover any interrupted migrations from previous runs
        await this.migrationManager.recoverPendingMigrations();

        // 5. Initial health and capacity evaluations
        await this.healthMonitor.checkAll().catch(() => {});
        await this.capacityManager.evaluateAll().catch(() => {});

        // 6. Start background monitoring timers
        this.healthMonitor.start();
        this.capacityManager.start();

        this.connected = true;
        this.logger.info("MongoShard automatic sharding client connected successfully", {
            shards: this.shardRegistry.getShardIds(),
            totalBuckets: this.config.totalBuckets
        });

        return this;
    }

    /**
     * Database accessor:
     * - db(name): returns ShardedDatabase
     * - db(name, shardName): returns raw MongoDB Db for that shard (backward compatible)
     */
    db(database, shardName) {
        if (!this.connected) {
            throw new Error("MongoClient is not connected. Call await client.connect() first.");
        }

        if (shardName) {
            // Direct access to specific shard database (backward compatibility)
            return this.connectionManager.getDb(shardName, database);
        }

        return new ShardedDatabase({
            database,
            client: this
        });
    }

    /**
     * Retrieves the raw underlying MongoClient for a specific shard.
     * Preserves backward compatibility with existing code.
     */
    getShard(name) {
        if (!this.connected) {
            throw new Error("MongoClient is not connected");
        }
        return this.connectionManager.getConnection(name);
    }

    /**
     * Returns the array of registered shard names.
     */
    getShardNames() {
        return this.shardRegistry.getShardIds();
    }

    /**
     * Rebalances virtual buckets across active shards.
     */
    async rebalance(database, collection) {
        return await this.shardManager.rebalance(database, collection);
    }

    /**
     * Adds a new physical shard dynamically to the cluster.
     */
    async addShard(shardConfig) {
        return await this.shardManager.addShard(shardConfig);
    }

    /**
     * Gracefully stops monitors and closes all connection pools.
     */
    async close() {
        this.healthMonitor.stop();
        this.capacityManager.stop();
        await this.connectionManager.closeAll();
        this.connected = false;
    }
}

/**
 * Backward compatibility alias
 */
export const MongoShard = MongoClient;
