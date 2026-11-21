import test, { describe, before, after } from "node:test";
import assert from "node:assert";
import { MongoClient } from "../index.js";
import { createDocumentComparator } from "../query/global-sort.js";

describe("Global Sorting and Pagination Test Suite", () => {
    let client;
    let scores;

    before(async () => {
        client = new MongoClient({
            shards: [
                { id: "shard_1", uri: "mongodb://127.0.0.1:27017", dbPrefix: "test_page_s1_" },
                { id: "shard_2", uri: "mongodb://127.0.0.1:27017", dbPrefix: "test_page_s2_" },
                { id: "shard_3", uri: "mongodb://127.0.0.1:27017", dbPrefix: "test_page_s3_" }
            ],
            logger: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} }
        });

        await client.connect();
        const db = client.db("test_pagination_db");
        await db.dropDatabase();
        scores = db.collection("scores");

        // Insert 50 documents with various scores that distribute across shards
        const docs = [];
        for (let i = 1; i <= 50; i++) {
            docs.push({
                _id: `PLAYER_${String(i).padStart(3, "0")}`,
                score: i * 5,
                tier: i > 25 ? "gold" : "silver"
            });
        }
        await scores.insertMany(docs);
    });

    after(async () => {
        if (client) {
            const db = client.db("test_pagination_db");
            await db.dropDatabase().catch(() => {});
            await client.close();
        }
    });

    test("Global sort descending returns strictly ordered sequence across all shards", async () => {
        const results = await scores.find({})
            .sort({ score: -1 })
            .toArray();

        assert.strictEqual(results.length, 50);

        // Verify strictly non-increasing score order
        for (let i = 0; i < results.length - 1; i++) {
            assert.ok(
                results[i].score >= results[i + 1].score,
                `Score order violation at index ${i}: ${results[i].score} should be >= ${results[i + 1].score}`
            );
        }

        assert.strictEqual(results[0].score, 250);
        assert.strictEqual(results[49].score, 5);
    });

    test("Global sort ascending returns strictly ordered sequence across all shards", async () => {
        const results = await scores.find({})
            .sort({ score: 1 })
            .toArray();

        assert.strictEqual(results.length, 50);

        for (let i = 0; i < results.length - 1; i++) {
            assert.ok(
                results[i].score <= results[i + 1].score,
                `Score order violation at index ${i}: ${results[i].score} should be <= ${results[i + 1].score}`
            );
        }

        assert.strictEqual(results[0].score, 5);
        assert.strictEqual(results[49].score, 250);
    });

    test("Global pagination (skip and limit) produces exact requested global window", async () => {
        // Fetch all 50 sorted descending as ground truth
        const allSorted = await scores.find({}).sort({ score: -1 }).toArray();

        // Fetch page 2: skip 15, limit 10 (indexes 15 to 24 in 0-based array)
        const page2 = await scores.find({})
            .sort({ score: -1 })
            .skip(15)
            .limit(10)
            .toArray();

        assert.strictEqual(page2.length, 10);

        const expectedSlice = allSorted.slice(15, 25);
        for (let i = 0; i < 10; i++) {
            assert.strictEqual(page2[i]._id, expectedSlice[i]._id);
            assert.strictEqual(page2[i].score, expectedSlice[i].score);
        }
    });

    test("Global skip does not drop extra documents due to independent per-shard skip", async () => {
        // If skip(10) were pushed down independently to all 3 shards, it would drop 30 docs total!
        // The global skip must drop exactly 10 docs globally, leaving 40 docs.
        const skipped = await scores.find({})
            .sort({ score: -1 })
            .skip(10)
            .toArray();

        assert.strictEqual(skipped.length, 40, "Global skip must drop exactly 10 documents, not 3 * 10");
    });

    test("Cursor async iteration with hasNext() and next()", async () => {
        const cursor = scores.find({}).sort({ score: -1 }).limit(5);

        const collected = [];
        while (await cursor.hasNext()) {
            collected.push(await cursor.next());
        }

        assert.strictEqual(collected.length, 5);
        assert.strictEqual(collected[0].score, 250);
        assert.strictEqual(collected[4].score, 230);
    });

    test("Cursor forEach executes callback for every document", async () => {
        const cursor = scores.find({}).sort({ score: 1 }).limit(3);
        const ids = [];

        await cursor.forEach(doc => {
            ids.push(doc._id);
        });

        assert.strictEqual(ids.length, 3);
        assert.strictEqual(ids[0], "PLAYER_001");
    });
});
