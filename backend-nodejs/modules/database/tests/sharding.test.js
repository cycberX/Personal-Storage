import test, { describe, before, after } from "node:test";
import assert from "node:assert";
import { MongoClient, HashGenerator } from "../index.js";

describe("Sharding and Topology Management Test Suite", () => {
    let client;
    let inventory;

    before(async () => {
        // Drop any prior test metadata db
        const tempClient = new MongoClient({
            shards: ["mongodb://127.0.0.1:27017"],
            logger: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} }
        });
        await tempClient.connect();
        await tempClient.connectionManager.getConnection("shard_1").db("test_sharding_metadata").dropDatabase();
        await tempClient.close();

        client = new MongoClient({
            shards: [
                { id: "shard_1", uri: "mongodb://127.0.0.1:27017", dbPrefix: "test_shd_s1_" },
                { id: "shard_2", uri: "mongodb://127.0.0.1:27017", dbPrefix: "test_shd_s2_" }
            ],
            metadataDbName: "test_sharding_metadata",
            totalBuckets: 512,
            logger: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} }
        });

        await client.connect();
        const db = client.db("test_sharding_db");
        await db.dropDatabase();
        inventory = db.collection("inventory");
    });

    after(async () => {
        if (client) {
            const db = client.db("test_sharding_db");
            await db.dropDatabase().catch(() => {});
            await client.metadataManager.db.dropDatabase().catch(() => {});
            await client.close();
        }
    });

    test("Deterministic stable hash generator always routes same _id to exact same bucket", () => {
        const hasher = new HashGenerator({ totalBuckets: 512 });

        const b1 = hasher.getBucketId("CONSISTENT_KEY");
        const b2 = hasher.getBucketId("CONSISTENT_KEY");
        const b3 = hasher.getBucketId("CONSISTENT_KEY");

        assert.strictEqual(b1, b2);
        assert.strictEqual(b2, b3);
        assert.ok(b1 >= 0 && b1 < 512);
    });

    test("Virtual buckets distribute evenly across initial active shards", () => {
        const dist = client.bucketManager.getDistributionStats();
        assert.strictEqual(client.bucketManager.totalBuckets, 512);

        // 2 shards -> 256 buckets each
        assert.strictEqual(dist["shard_1"], 256);
        assert.strictEqual(dist["shard_2"], 256);
    });

    test("Insert documents and verify routing consistency across updates and deletes", async () => {
        // Insert doc
        await inventory.insertOne({
            _id: "ITEM_999",
            name: "Mechanical Keyboard",
            qty: 15,
            price: 120
        });

        // Update doc
        const updateRes = await inventory.updateOne(
            { _id: "ITEM_999" },
            { $inc: { qty: -2 }, $set: { status: "in_stock" } }
        );
        assert.strictEqual(updateRes.matchedCount, 1);
        assert.strictEqual(updateRes.modifiedCount, 1);

        // Verify update
        const updatedDoc = await inventory.findOne({ _id: "ITEM_999" });
        assert.strictEqual(updatedDoc.qty, 13);
        assert.strictEqual(updatedDoc.status, "in_stock");

        // Delete doc
        const deleteRes = await inventory.deleteOne({ _id: "ITEM_999" });
        assert.strictEqual(deleteRes.deletedCount, 1);

        const checkDeleted = await inventory.findOne({ _id: "ITEM_999" });
        assert.strictEqual(checkDeleted, null);
    });

    test("Dynamically add a new shard without modifying developer API", async () => {
        assert.strictEqual(client.getShardNames().length, 2);

        // Add 3rd shard
        await client.addShard({
            id: "shard_3",
            uri: "mongodb://127.0.0.1:27017",
            dbPrefix: "test_shd_s3_"
        });

        assert.strictEqual(client.getShardNames().length, 3);
        assert.ok(client.getShardNames().includes("shard_3"));

        // Developer API works identically with 3 shards
        await inventory.insertOne({
            _id: "POST_SCALE_ITEM",
            name: "Mousepad",
            qty: 50
        });

        const found = await inventory.findOne({ _id: "POST_SCALE_ITEM" });
        assert.ok(found);
        assert.strictEqual(found.name, "Mousepad");
    });
});
