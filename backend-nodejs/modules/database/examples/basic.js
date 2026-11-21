import { MongoClient } from "../index.js";

async function main() {
    // 1. Initialize client with multi-shard configuration
    const client = new MongoClient({
        shards: [
            { id: "shard_1", uri: "mongodb://127.0.0.1:27017", dbPrefix: "shard1_" },
            { id: "shard_2", uri: "mongodb://127.0.0.1:27017", dbPrefix: "shard2_" },
            { id: "shard_3", uri: "mongodb://127.0.0.1:27017", dbPrefix: "shard3_" }
        ]
    });

    try {
        console.log("Connecting to MongoShard cluster...");
        await client.connect();

        // 2. Select database & collection (developer interacts with standard MongoDB API)
        const db = client.db("business");
        const users = db.collection("users");

        // Clean previous test run
        await db.dropDatabase();

        // 3. Insert document with developer-controlled _id
        console.log("\n--- Inserting Document ---");
        const insertRes = await users.insertOne({
            _id: "USER_100001",
            name: "John Doe",
            country: "India",
            age: 30,
            createdAt: new Date()
        });
        console.log("Insert result:", insertRes);

        // 4. Query document directly by _id (direct routing to single physical shard)
        console.log("\n--- Direct _id Lookup ---");
        const user = await users.findOne({ _id: "USER_100001" });
        console.log("User by ID:", user);

        // 5. Query without _id (scatter-gather across all shards)
        console.log("\n--- Query by Field (Scatter-Gather) ---");
        const indiaUsers = await users.find({ country: "India" }).toArray();
        console.log("Found in India:", indiaUsers);

        // 6. Aggregation
        console.log("\n--- Aggregation ---");
        const agg = await users.aggregate([
            { $match: { country: "India" } },
            { $group: { _id: "$country", count: { $sum: 1 } } }
        ]);
        console.log("Aggregation result:", agg);

    } catch (err) {
        console.error("Basic example error:", err);
    } finally {
        await client.close();
        console.log("\nConnection closed successfully.");
    }
}

main();
