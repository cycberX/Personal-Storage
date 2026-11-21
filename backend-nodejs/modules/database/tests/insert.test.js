import test, { describe, before, after } from "node:test";
import assert from "node:assert";
import { ObjectId } from "mongodb";
import { MongoClient, MissingIdError, DuplicateIdError } from "../index.js";

describe("Insert Operations Test Suite", () => {
    let client;
    let users;

    before(async () => {
        client = new MongoClient({
            shards: [
                { id: "shard_1", uri: "mongodb://127.0.0.1:27017", dbPrefix: "test_ins_s1_" },
                { id: "shard_2", uri: "mongodb://127.0.0.1:27017", dbPrefix: "test_ins_s2_" },
                { id: "shard_3", uri: "mongodb://127.0.0.1:27017", dbPrefix: "test_ins_s3_" }
            ],
            logger: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} }
        });

        await client.connect();
        const db = client.db("test_insert_db");
        await db.dropDatabase();
        users = db.collection("users");
    });

    after(async () => {
        if (client) {
            const db = client.db("test_insert_db");
            await db.dropDatabase().catch(() => {});
            await client.close();
        }
    });

    test("insertOne with developer-controlled string _id", async () => {
        const res = await users.insertOne({
            _id: "STR_ID_101",
            name: "Alice",
            role: "Engineer"
        });

        assert.strictEqual(res.acknowledged, true);
        assert.strictEqual(res.insertedId, "STR_ID_101");

        const found = await users.findOne({ _id: "STR_ID_101" });
        assert.ok(found);
        assert.strictEqual(found.name, "Alice");
    });

    test("insertOne with developer-controlled numeric _id", async () => {
        const res = await users.insertOne({
            _id: 998877,
            name: "Bob",
            role: "Designer"
        });

        assert.strictEqual(res.acknowledged, true);
        assert.strictEqual(res.insertedId, 998877);

        const found = await users.findOne({ _id: 998877 });
        assert.ok(found);
        assert.strictEqual(found.name, "Bob");
    });

    test("insertOne with developer-controlled ObjectId", async () => {
        const customOid = new ObjectId("507f1f77bcf86cd799439011");
        const res = await users.insertOne({
            _id: customOid,
            name: "Charlie",
            role: "Product"
        });

        assert.strictEqual(res.acknowledged, true);
        assert.deepStrictEqual(res.insertedId, customOid);

        const found = await users.findOne({ _id: customOid });
        assert.ok(found);
        assert.strictEqual(found.name, "Charlie");
    });

    test("Rejects document without _id", async () => {
        await assert.rejects(
            async () => {
                await users.insertOne({ name: "NoIdUser" });
            },
            err => {
                assert.ok(err instanceof MissingIdError);
                return true;
            }
        );
    });

    test("Each document lands on EXACTLY ONE physical shard", async () => {
        const testId = "EXACT_ONE_SHARD_DOC";
        await users.insertOne({ _id: testId, payload: "test" });

        let foundCount = 0;
        for (const shardId of client.getShardNames()) {
            const rawDb = client.db("test_insert_db", shardId);
            const doc = await rawDb.collection("users").findOne({ _id: testId });
            if (doc) {
                foundCount++;
            }
        }

        assert.strictEqual(foundCount, 1, "Document must exist on exactly one physical shard");
    });

    test("insertMany across multiple shards preserves index mapping and unified result", async () => {
        const batch = [
            { _id: "BATCH_1", val: 10 },
            { _id: "BATCH_2", val: 20 },
            { _id: "BATCH_3", val: 30 },
            { _id: "BATCH_4", val: 40 },
            { _id: "BATCH_5", val: 50 },
            { _id: "BATCH_6", val: 60 }
        ];

        const result = await users.insertMany(batch);
        assert.strictEqual(result.acknowledged, true);
        assert.strictEqual(result.insertedCount, 6);

        // Verify index-to-id mapping
        assert.strictEqual(result.insertedIds[0], "BATCH_1");
        assert.strictEqual(result.insertedIds[5], "BATCH_6");

        // Verify all 6 exist
        const allFound = await users.find({ _id: { $in: batch.map(b => b._id) } }).toArray();
        assert.strictEqual(allFound.length, 6);
    });

    test("insertMany rejects intra-batch duplicate _id values early", async () => {
        const duplicateBatch = [
            { _id: "DUP_BATCH_KEY", val: 1 },
            { _id: "DUP_BATCH_KEY", val: 2 }
        ];

        await assert.rejects(
            async () => {
                await users.insertMany(duplicateBatch);
            },
            err => {
                assert.ok(err instanceof DuplicateIdError);
                return true;
            }
        );
    });

    test("Duplicate key insertion throws DuplicateIdError", async () => {
        await users.insertOne({ _id: "ALREADY_EXISTS", data: "initial" });

        await assert.rejects(
            async () => {
                await users.insertOne({ _id: "ALREADY_EXISTS", data: "clash" });
            },
            err => {
                assert.ok(err instanceof DuplicateIdError);
                return true;
            }
        );
    });

    test("Sequential _id values do not create a hotspot (hashes disperse across shards)", async () => {
        const shardCounts = {};
        for (const s of client.getShardNames()) {
            shardCounts[s] = 0;
        }

        const count = 90;
        for (let i = 1; i <= count; i++) {
            const id = `USER_SEQ_${i}`;
            const route = client.router.routeById(id);
            shardCounts[route.shardId] = (shardCounts[route.shardId] || 0) + 1;
        }

        // Each shard out of 3 should get roughly 30% of items (no single shard monopolizes writes)
        for (const [shardId, c] of Object.entries(shardCounts)) {
            assert.ok(c > 15, `Shard ${shardId} got ${c} items, expected > 15 for even distribution`);
        }
    });
});
