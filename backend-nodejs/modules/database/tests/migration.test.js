import test, { describe, before, after } from "node:test";
import assert from "node:assert";
import { MongoClient } from "../index.js";

describe("Data Migration Test Suite", () => {
    let client;
    let records;

    before(async () => {
        // Drop any prior test metadata db
        const tempClient = new MongoClient({
            shards: ["mongodb://127.0.0.1:27017"],
            logger: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} }
        });
        await tempClient.connect();
        await tempClient.connectionManager.getConnection("shard_1").db("test_migration_metadata").dropDatabase();
        await tempClient.close();

        client = new MongoClient({
            shards: [
                { id: "shard_1", uri: "mongodb://127.0.0.1:27017", dbPrefix: "test_mig_s1_" },
                { id: "shard_2", uri: "mongodb://127.0.0.1:27017", dbPrefix: "test_mig_s2_" }
            ],
            metadataDbName: "test_migration_metadata",
            totalBuckets: 128,
            logger: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} }
        });

        await client.connect();
        const db = client.db("test_migration_db");
        await db.dropDatabase();
        records = db.collection("records");
    });

    after(async () => {
        if (client) {
            const db = client.db("test_migration_db");
            await db.dropDatabase().catch(() => {});
            await client.metadataManager.db.dropDatabase().catch(() => {});
            await client.close();
        }
    });

    test("Execute complete bucket migration sequence with verification and cleanup", async () => {
        // 1. Pick a bucket owned by shard_1
        const shard1Buckets = client.bucketManager.getBucketsForShard("shard_1");
        assert.ok(shard1Buckets.length > 0);
        const targetBucket = shard1Buckets[0];
        const targetBucketId = targetBucket.bucketId;

        // 2. Find or generate an _id that maps to targetBucketId
        let docId = null;
        for (let i = 1; i <= 20000; i++) {
            const candidate = `REC_${i}`;
            if (client.hashGenerator.getBucketId(candidate) === targetBucketId) {
                docId = candidate;
                break;
            }
        }
        assert.ok(docId, "Found document ID that maps to target bucket");

        // 3. Insert document onto shard_1
        await records.insertOne({
            _id: docId,
            title: "Pre-migration record",
            status: "initial"
        });

        // Verify it landed on shard_1
        const rawDb1 = client.db("test_migration_db", "shard_1");
        const docOnShard1 = await rawDb1.collection("records").findOne({ _id: docId });
        assert.ok(docOnShard1, "Document must exist on source shard_1 before migration");

        // 4. Trigger migration of targetBucketId from shard_1 to shard_2
        const migrationResult = await client.migrationManager.migrateBucket({
            bucketId: targetBucketId,
            sourceShardId: "shard_1",
            destinationShardId: "shard_2",
            database: "test_migration_db",
            collection: "records"
        });

        assert.strictEqual(migrationResult.migrationState, "completed");
        assert.strictEqual(migrationResult.verificationStatus.verified, true);

        // 5. Verify ownership transferred to shard_2 in metadata
        const newOwner = client.bucketManager.getShardIdForBucket(targetBucketId);
        assert.strictEqual(newOwner, "shard_2", "Virtual bucket must now belong to shard_2");

        // 6. Verify document now exists on destination shard_2
        const rawDb2 = client.db("test_migration_db", "shard_2");
        const docOnShard2 = await rawDb2.collection("records").findOne({ _id: docId });
        assert.ok(docOnShard2, "Document must exist on destination shard_2 after migration");

        // 7. Verify source cleanup on shard_1
        const docCleaned = await rawDb1.collection("records").findOne({ _id: docId });
        assert.strictEqual(docCleaned, null, "Source document must be cleaned up from shard_1");

        // 8. Normal query through sharded client transparently reads from shard_2
        const readThroughClient = await records.findOne({ _id: docId });
        assert.ok(readThroughClient);
        assert.strictEqual(readThroughClient._id, docId);
    });

    test("Concurrent writes during migration are captured via dual-write without data loss", async () => {
        // Pick another bucket owned by shard_1
        const shard1Buckets = client.bucketManager.getBucketsForShard("shard_1");
        const bucketToMigrate = shard1Buckets[0];
        const bId = bucketToMigrate.bucketId;

        // Find an ID for this bucket
        let concDocId = null;
        for (let i = 20001; i <= 40000; i++) {
            const candidate = `CONC_REC_${i}`;
            if (client.hashGenerator.getBucketId(candidate) === bId) {
                concDocId = candidate;
                break;
            }
        }
        assert.ok(concDocId);

        // Mark bucket as migrating manually to simulate active migration window
        await client.metadataManager.setBucketMigrating(bId, "shard_2", "test_conc_mig", bucketToMigrate.version);
        client.bucketManager.updateBucketLocal(bId, {
            status: "migrating",
            migrationStatus: {
                migrationId: "test_conc_mig",
                targetShardId: "shard_2",
                state: "copying"
            }
        });

        // Insert document during active migration
        await records.insertOne({
            _id: concDocId,
            content: "Written while migrating"
        });

        // Verify dual-write: doc was written to source AND destination!
        const rawDb1 = client.db("test_migration_db", "shard_1");
        const rawDb2 = client.db("test_migration_db", "shard_2");

        const onSource = await rawDb1.collection("records").findOne({ _id: concDocId });
        const onDest = await rawDb2.collection("records").findOne({ _id: concDocId });

        assert.ok(onSource, "Must exist on source shard");
        assert.ok(onDest, "Must exist on destination shard due to dual-write");

        // Rollback or complete
        await client.metadataManager.rollbackBucketMigration(bId, "shard_1");
        client.bucketManager.updateBucketLocal(bId, {
            shardId: "shard_1",
            status: "active",
            migrationStatus: null
        });
    });
});
