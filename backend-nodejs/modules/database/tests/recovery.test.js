import test, { describe, before, after } from "node:test";
import assert from "node:assert";
import { MongoClient } from "../index.js";

describe("Recovery and Persistence Test Suite", () => {
    const shardsConfig = [
        { id: "shard_1", uri: "mongodb://127.0.0.1:27017", dbPrefix: "test_rec_s1_" },
        { id: "shard_2", uri: "mongodb://127.0.0.1:27017", dbPrefix: "test_rec_s2_" }
    ];
    const metadataDbName = "test_recovery_metadata";

    before(async () => {
        const tempClient = new MongoClient({
            shards: ["mongodb://127.0.0.1:27017"],
            logger: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} }
        });
        await tempClient.connect();
        await tempClient.connectionManager.getConnection("shard_1").db(metadataDbName).dropDatabase();
        await tempClient.connectionManager.getConnection("shard_1").db("test_rec_s1_test_recovery_db").dropDatabase();
        await tempClient.connectionManager.getConnection("shard_1").db("test_rec_s2_test_recovery_db").dropDatabase();
        await tempClient.close();
    });

    after(async () => {
        const tempClient = new MongoClient({
            shards: ["mongodb://127.0.0.1:27017"],
            logger: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} }
        });
        await tempClient.connect();
        await tempClient.connectionManager.getConnection("shard_1").db(metadataDbName).dropDatabase().catch(() => {});
        await tempClient.connectionManager.getConnection("shard_1").db("test_rec_s1_test_recovery_db").dropDatabase().catch(() => {});
        await tempClient.connectionManager.getConnection("shard_1").db("test_rec_s2_test_recovery_db").dropDatabase().catch(() => {});
        await tempClient.close();
    });

    test("Application restart recovers metadata and existing bucket allocations", async () => {
        // Step 1: Start First Client Instance
        const client1 = new MongoClient({
            shards: shardsConfig,
            metadataDbName,
            totalBuckets: 256,
            logger: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} }
        });

        await client1.connect();
        const db1 = client1.db("test_recovery_db");
        const orders1 = db1.collection("orders");

        await orders1.insertOne({
            _id: "ORD_RECOVER_001",
            amount: 1500,
            status: "paid"
        });

        const bucketForDoc = client1.router.routeById("ORD_RECOVER_001").bucketId;
        const shardForDoc = client1.router.routeById("ORD_RECOVER_001").shardId;

        // Step 2: Simulate application shutdown
        await client1.close();

        // Step 3: Start Second Client Instance (simulating application restart)
        const client2 = new MongoClient({
            shards: shardsConfig,
            metadataDbName,
            totalBuckets: 256,
            logger: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} }
        });

        await client2.connect();
        const db2 = client2.db("test_recovery_db");
        const orders2 = db2.collection("orders");

        // Verify routing mapping for the document is identical
        const restoredBucket = client2.router.routeById("ORD_RECOVER_001").bucketId;
        const restoredShard = client2.router.routeById("ORD_RECOVER_001").shardId;

        assert.strictEqual(restoredBucket, bucketForDoc);
        assert.strictEqual(restoredShard, shardForDoc);

        // Verify document is readable
        const restoredDoc = await orders2.findOne({ _id: "ORD_RECOVER_001" });
        assert.ok(restoredDoc);
        assert.strictEqual(restoredDoc.amount, 1500);

        await client2.close();
    });

    test("Startup recovery cleans up and rolls back interrupted migrations", async () => {
        // 1. Setup client to record an interrupted migration
        const clientA = new MongoClient({
            shards: shardsConfig,
            metadataDbName,
            totalBuckets: 256,
            logger: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} }
        });
        await clientA.connect();

        // Mark a bucket as migrating
        const testBucketId = 15;
        const originalOwner = clientA.bucketManager.getShardIdForBucket(testBucketId);
        const targetShard = originalOwner === "shard_1" ? "shard_2" : "shard_1";

        await clientA.metadataManager.setBucketMigrating(testBucketId, targetShard, "crashed_mig_123", 1);
        await clientA.metadataManager.saveMigration({
            migrationId: "crashed_mig_123",
            sourceShard: originalOwner,
            destinationShard: targetShard,
            affectedBuckets: [testBucketId],
            database: "test_recovery_db",
            collection: "orders",
            migrationState: "copying",
            checkpoint: { processedCount: 5 }
        });

        // Abruptly close client without completing migration
        await clientA.close();

        // 2. Client B connects: startup recovery should detect and rollback incomplete migration
        const clientB = new MongoClient({
            shards: shardsConfig,
            metadataDbName,
            totalBuckets: 256,
            logger: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} }
        });

        await clientB.connect();

        // Verify bucket status was safely rolled back to active on original owner
        const recoveredBucket = clientB.bucketManager.getBucket(testBucketId);
        assert.strictEqual(recoveredBucket.status, "active");
        assert.strictEqual(recoveredBucket.shardId, originalOwner);
        assert.strictEqual(recoveredBucket.migrationStatus, null);

        // Verify migration record was updated to rolled_back
        const migRecord = await clientB.metadataManager.migrationsCol.findOne({ migrationId: "crashed_mig_123" });
        assert.strictEqual(migRecord.migrationState, "rolled_back");

        await clientB.close();
    });
});
