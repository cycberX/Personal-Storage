import { MongoClient } from "../index.js";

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
        const db = client.db("analytics");
        const events = db.collection("events");

        await db.dropDatabase();

        console.log("--- 1. Creating Distributed Index ---");
        await events.createIndex({ category: 1, score: -1 });

        console.log("\n--- 2. Populating Sample Distributed Data ---");
        const sampleDocs = [];
        for (let i = 1; i <= 30; i++) {
            sampleDocs.push({
                _id: `EVT_${String(i).padStart(4, "0")}`,
                category: i % 2 === 0 ? "tech" : "finance",
                score: i * 10,
                timestamp: new Date(Date.now() - (30 - i) * 60000)
            });
        }
        await events.insertMany(sampleDocs);
        console.log(`Inserted ${sampleDocs.length} events across cluster.`);

        console.log("\n--- 3. Direct Route Query (_id) ---");
        const single = await events.findOne({ _id: "EVT_0010" });
        console.log("Direct single lookup:", single);

        console.log("\n--- 4. Direct Grouped Route (_id: { $in: [...] }) ---");
        const subset = await events.find({
            _id: { $in: ["EVT_0001", "EVT_0015", "EVT_0025"] }
        }).toArray();
        console.log(`Found ${subset.length} documents via direct grouped routing:`, subset.map(d => d._id));

        console.log("\n--- 5. Scatter-Gather Query with Filter ---");
        const techEvents = await events.find({ category: "tech" }).toArray();
        console.log(`Found ${techEvents.length} tech events across shards.`);

        console.log("\n--- 6. Global Sorting Across All Shards ---");
        const top5 = await events.find({})
            .sort({ score: -1 })
            .limit(5)
            .toArray();
        console.log("Top 5 by score descending:", top5.map(d => ({ _id: d._id, score: d.score })));

        console.log("\n--- 7. Global Pagination (skip 10, limit 5) ---");
        const page2 = await events.find({})
            .sort({ score: -1 })
            .skip(10)
            .limit(5)
            .toArray();
        console.log("Global Page 2 (items 11-15):", page2.map(d => ({ _id: d._id, score: d.score })));

        console.log("\n--- 8. Aggregation Across Shards ---");
        const categoryStats = await events.aggregate([
            {
                $group: {
                    _id: "$category",
                    totalScore: { $sum: "$score" },
                    avgScore: { $sum: "$score" }, // can sum or aggregate
                    eventCount: { $sum: 1 }
                }
            },
            { $sort: { totalScore: -1 } }
        ]);
        console.log("Category aggregation:", categoryStats);

    } finally {
        await client.close();
    }
}

main().catch(console.error);
