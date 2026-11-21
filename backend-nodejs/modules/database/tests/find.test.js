import test, { describe, before, after } from "node:test";
import assert from "node:assert";
import { MongoClient } from "../index.js";

describe("Find and Query Operations Test Suite", () => {
    let client;
    let products;

    before(async () => {
        client = new MongoClient({
            shards: [
                { id: "shard_1", uri: "mongodb://127.0.0.1:27017", dbPrefix: "test_find_s1_" },
                { id: "shard_2", uri: "mongodb://127.0.0.1:27017", dbPrefix: "test_find_s2_" },
                { id: "shard_3", uri: "mongodb://127.0.0.1:27017", dbPrefix: "test_find_s3_" }
            ],
            logger: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} }
        });

        await client.connect();
        const db = client.db("test_find_db");
        await db.dropDatabase();
        products = db.collection("products");

        // Seed data
        const items = [
            { _id: "P_001", category: "electronics", brand: "Sony", price: 200, rating: 4.5 },
            { _id: "P_002", category: "electronics", brand: "Samsung", price: 300, rating: 4.8 },
            { _id: "P_003", category: "furniture", brand: "IKEA", price: 150, rating: 4.0 },
            { _id: "P_004", category: "electronics", brand: "Sony", price: 400, rating: 4.7 },
            { _id: "P_005", category: "clothing", brand: "Nike", price: 80, rating: 4.3 },
            { _id: "P_006", category: "furniture", brand: "Herman Miller", price: 900, rating: 4.9 },
            { _id: "P_007", category: "clothing", brand: "Adidas", price: 75, rating: 4.1 },
            { _id: "P_008", category: "books", brand: "Penguin", price: 20, rating: 4.6 }
        ];
        await products.insertMany(items);
    });

    after(async () => {
        if (client) {
            const db = client.db("test_find_db");
            await db.dropDatabase().catch(() => {});
            await client.close();
        }
    });

    test("Direct routing on exact _id queries single target shard", async () => {
        const item = await products.findOne({ _id: "P_002" });
        assert.ok(item);
        assert.strictEqual(item._id, "P_002");
        assert.strictEqual(item.brand, "Samsung");
    });

    test("Direct routing on _id: { $eq: ... } queries single target shard", async () => {
        const item = await products.findOne({ _id: { $eq: "P_003" } });
        assert.ok(item);
        assert.strictEqual(item._id, "P_003");
        assert.strictEqual(item.category, "furniture");
    });

    test("Direct grouped routing on _id: { $in: [...] } queries only relevant shards and merges results", async () => {
        const ids = ["P_001", "P_004", "P_006"];
        const results = await products.find({ _id: { $in: ids } }).toArray();

        assert.strictEqual(results.length, 3);
        const returnedIds = results.map(r => r._id).sort();
        assert.deepStrictEqual(returnedIds, ["P_001", "P_004", "P_006"]);
    });

    test("Scatter-gather query without _id finds matches across all shards", async () => {
        const electronics = await products.find({ category: "electronics" }).toArray();
        assert.strictEqual(electronics.length, 3);

        const brands = electronics.map(e => e.brand).sort();
        assert.deepStrictEqual(brands, ["Samsung", "Sony", "Sony"]);
    });

    test("countDocuments correctly aggregates count across shards", async () => {
        const total = await products.countDocuments({});
        assert.strictEqual(total, 8);

        const clothingCount = await products.countDocuments({ category: "clothing" });
        assert.strictEqual(clothingCount, 2);
    });

    test("estimatedDocumentCount returns total across shards", async () => {
        const est = await products.estimatedDocumentCount();
        assert.ok(est >= 8);
    });

    test("distinct returns deduplicated set of values from all shards", async () => {
        const categories = await products.distinct("category");
        categories.sort();
        assert.deepStrictEqual(categories, ["books", "clothing", "electronics", "furniture"]);

        const brands = await products.distinct("brand", { category: "electronics" });
        brands.sort();
        assert.deepStrictEqual(brands, ["Samsung", "Sony"]);
    });

    test("Distributed aggregation with $match, $group, $sort", async () => {
        const agg = await products.aggregate([
            { $match: { price: { $gte: 50 } } },
            {
                $group: {
                    _id: "$category",
                    totalRevenue: { $sum: "$price" },
                    itemCount: { $sum: 1 }
                }
            },
            { $sort: { totalRevenue: -1 } }
        ]);

        assert.ok(agg.length > 0);
        // Verify furniture: Herman Miller (900) + IKEA (150) = 1050
        const furniture = agg.find(g => g._id === "furniture");
        assert.ok(furniture);
        assert.strictEqual(furniture.totalRevenue, 1050);
        assert.strictEqual(furniture.itemCount, 2);
    });

    test("Distributed aggregation with $count", async () => {
        const res = await products.aggregate([
            { $match: { category: "electronics" } },
            { $count: "numElectronics" }
        ]);

        assert.strictEqual(res.length, 1);
        assert.strictEqual(res[0].numElectronics, 3);
    });
});
