import { MongoClient, MissingIdError, DuplicateIdError } from "../index.js";

async function main() {
    const client = new MongoClient({
        shards: [
            { id: "shard_1", uri: "mongodb://127.0.0.1:27017", dbPrefix: "shard1_" },
            { id: "shard_2", uri: "mongodb://127.0.0.1:27017", dbPrefix: "shard2_" },
            { id: "shard_3", uri: "mongodb://127.0.0.1:27017", dbPrefix: "shard3_" }
        ]
    });

    try {
        await client.connect();
        const db = client.db("commerce");
        const products = db.collection("products");

        await db.dropDatabase();

        console.log("--- 1. Testing insertOne ---");
        const resOne = await products.insertOne({
            _id: "PROD_001",
            name: "MacBook Pro",
            price: 1999
        });
        console.log("Single insert result:", resOne);

        console.log("\n--- 2. Testing insertMany Across Multiple Shards ---");
        const batch = [
            { _id: "PROD_002", name: "iPhone 15", price: 999 },
            { _id: "PROD_003", name: "iPad Pro", price: 799 },
            { _id: "PROD_004", name: "Apple Watch", price: 399 },
            { _id: "PROD_005", name: "AirPods Pro", price: 249 },
            { _id: "PROD_006", name: "Studio Display", price: 1599 }
        ];

        const resMany = await products.insertMany(batch);
        console.log("Batch insert summary:", {
            acknowledged: resMany.acknowledged,
            insertedCount: resMany.insertedCount,
            insertedIds: resMany.insertedIds
        });

        console.log("\n--- 3. Verifying Physical Shard Distribution ---");
        for (const shardId of client.getShardNames()) {
            const rawDb = client.db("commerce", shardId);
            const count = await rawDb.collection("products").countDocuments({});
            const shardDocs = await rawDb.collection("products").find({}, { projection: { _id: 1, name: 1 } }).toArray();
            console.log(`Shard '${shardId}' holds ${count} document(s):`, shardDocs.map(d => d._id));
        }

        console.log("\n--- 4. Testing Mandatory _id Enforcement ---");
        try {
            await products.insertOne({ name: "Invalid Product Without _id" });
        } catch (err) {
            console.log("Successfully caught missing _id error:", err.message);
        }

        console.log("\n--- 5. Testing Duplicate _id Error Handling ---");
        try {
            await products.insertOne({ _id: "PROD_001", name: "Duplicate Key" });
        } catch (err) {
            console.log("Successfully caught duplicate _id error:", err.message);
        }

    } finally {
        await client.close();
    }
}

main().catch(console.error);
