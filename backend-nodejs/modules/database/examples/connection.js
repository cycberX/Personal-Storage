
import { MongoShard } from "../src/index.js";

const mongo = new MongoShard({
    shards: [
        "mongodb://localhost:27017",
        "mongodb://localhost:27017",
        "mongodb://localhost:27017"
    ]
});

async function testShard(shardName) {
    console.log(`\n========== ${shardName} ==========`);

    const client = mongo.getShard(shardName);

    // 1. Get database list
    console.log("\nDATABASE LIST");

    const databases = await client.db("admin")
        .admin()
        .listDatabases();

    console.log(
        databases.databases.map(db => db.name)
    );

    // 2. Select database
    const db = client.db("mongoshard_test");

    // 3. Create collection
    const collectionName = "users";

    const existingCollections = await db
        .listCollections(
            { name: collectionName },
            { nameOnly: true }
        )
        .toArray();

    if (existingCollections.length === 0) {
        await db.createCollection(collectionName);
        console.log("\nCollection created:", collectionName);
    } else {
        console.log("\nCollection already exists:", collectionName);
    }

    // 4. Get collection list
    console.log("\nCOLLECTION LIST");

    const collections = await db
        .listCollections({}, { nameOnly: true })
        .toArray();

    console.log(collections.map(c => c.name));

    // 5. Get collection
    const users = db.collection(collectionName);

    // 6. Insert documents
    const result = await users.insertMany([
        {
            name: "Alex",
            shard: shardName,
            age: 25
        },
        {
            name: "John",
            shard: shardName,
            age: 28
        }
    ]);

    console.log("\nINSERTED DOCUMENTS:", result.insertedCount);

    // 7. Get all documents
    console.log("\nALL DOCUMENTS");

    const data = await users.find({}).toArray();

    console.log(data);

    // 8. Find one document
    console.log("\nFIND ONE");

    const user = await users.findOne({
        name: "Alex"
    });

    console.log(user);

    // 9. Count documents
    console.log("\nDOCUMENT COUNT");

    console.log(await users.countDocuments());

    // 10. Test aggregation
    console.log("\nAGGREGATION");

    const aggregation = await users.aggregate([
        {
            $group: {
                _id: "$shard",
                total: { $sum: 1 }
            }
        }
    ]).toArray();

    console.log(aggregation);
}

async function main() {
    try {
        console.log("Connecting to MongoDB shards...");

        await mongo.connect();

        console.log("Connected successfully!");

        console.log("\nREGISTERED SHARDS:");
        console.log(mongo.getShardNames());

        for (const shardName of mongo.getShardNames()) {
            await testShard(shardName);
        }

        console.log("\nALL TESTS COMPLETED");

    } catch (error) {
        console.error("\nTEST FAILED:", error.message);

        if (error.failures) {
            console.error(error.failures);
        }

    } finally {
        await mongo.close();
        console.log("\nAll connections closed.");
    }
}

main();
