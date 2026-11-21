import test, { describe, before, after } from "node:test";
import assert from "node:assert";
import { MongoClient, CapacityError, CapacityManager } from "../index.js";

describe("Database Capacity Management Test Suite", () => {
    let client;
    let items;

    before(async () => {
        const tempClient = new MongoClient({
            shards: ["mongodb://127.0.0.1:27017"],
            logger: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} }
        });
        await tempClient.connect();
        await tempClient.connectionManager.getConnection("shard_1").db("test_capacity_metadata").dropDatabase();
        await tempClient.close();

        client = new MongoClient({
            shards: [
                { id: "shard_1", uri: "mongodb://127.0.0.1:27017", dbPrefix: "test_cap_s1_" },
                { id: "shard_2", uri: "mongodb://127.0.0.1:27017", dbPrefix: "test_cap_s2_" }
            ],
            metadataDbName: "test_capacity_metadata",
            capacityThresholds: {
                normal: 0.50,
                warning: 0.70,
                critical: 0.85,
                full: 0.95
            },
            logger: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} }
        });

        await client.connect();
        const db = client.db("test_capacity_db");
        await db.dropDatabase();
        items = db.collection("items");
    });

    after(async () => {
        if (client) {
            const db = client.db("test_capacity_db");
            await db.dropDatabase().catch(() => {});
            await client.metadataManager.db.dropDatabase().catch(() => {});
            await client.close();
        }
    });

    test("CapacityManager evaluates database stats and updates registry", async () => {
        const stats = await client.capacityManager.evaluateAll();

        assert.ok(stats["shard_1"]);
        assert.ok(stats["shard_2"]);
        assert.strictEqual(typeof stats["shard_1"].currentStorageBytes, "number");
        assert.strictEqual(typeof stats["shard_1"].percentUsed, "number");
        assert.ok(["normal", "warning", "critical", "full"].includes(stats["shard_1"].status));
    });

    test("Selecting best candidate shard excludes shards at critical or full capacity", () => {
        // Manually set shard_1 to full (96%) and shard_2 to normal (20%)
        client.shardRegistry.updateCapacity("shard_1", {
            percentUsed: 0.96,
            status: "full"
        });
        client.shardRegistry.updateCapacity("shard_2", {
            percentUsed: 0.20,
            status: "normal"
        });

        const best = client.capacityManager.getBestTargetShard();
        assert.strictEqual(best.id, "shard_2", "Should pick shard_2 because shard_1 is full");
    });

    test("Write fails with CapacityError when target shard reaches FULL status", async () => {
        // Mark both shards as full
        client.shardRegistry.updateCapacity("shard_1", {
            percentUsed: 0.98,
            status: "full"
        });
        client.shardRegistry.updateCapacity("shard_2", {
            percentUsed: 0.97,
            status: "full"
        });

        await assert.rejects(
            async () => {
                await items.insertOne({
                    _id: "WILL_FAIL_DUE_TO_CAPACITY",
                    data: "overflow"
                });
            },
            err => {
                assert.ok(err instanceof CapacityError);
                assert.ok(/FULL capacity/i.test(err.message));
                return true;
            }
        );

        // Reset shard capacities back to normal
        client.shardRegistry.updateCapacity("shard_1", { percentUsed: 0.1, status: "normal" });
        client.shardRegistry.updateCapacity("shard_2", { percentUsed: 0.1, status: "normal" });
    });

    test("getBestTargetShard throws CapacityError when all shards are full or unavailable", () => {
        client.shardRegistry.updateCapacity("shard_1", { status: "full", percentUsed: 0.99 });
        client.shardRegistry.updateCapacity("shard_2", { status: "full", percentUsed: 0.99 });

        assert.throws(
            () => {
                client.capacityManager.getBestTargetShard();
            },
            err => {
                assert.ok(err instanceof CapacityError);
                return true;
            }
        );

        // Reset
        client.shardRegistry.updateCapacity("shard_1", { percentUsed: 0.1, status: "normal" });
        client.shardRegistry.updateCapacity("shard_2", { percentUsed: 0.1, status: "normal" });
    });
});
