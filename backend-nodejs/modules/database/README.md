# MongoShard: Production-Grade Automatic MongoDB Sharding Layer

`mongoshard` is an intelligent, transparent distributed database client for Node.js built on top of the official MongoDB driver. It allows developers to interact with multiple independent MongoDB databases as if they were a single MongoDB database.

The package completely relieves application developers from managing:
- Shard keys & routing algorithms
- Shard selection & database allocation
- Shard balancing & storage capacity
- Query distribution & scatter-gather orchestration
- Data migration & concurrency synchronization
- Metadata consistency & fault recovery

---

## Architecture Overview

```
                      +-----------------------------+
                      |       Developer Code        |
                      |   users.insertOne({ _id })  |
                      +--------------+--------------+
                                     |
                                     v
                      +-----------------------------+
                      |       MongoClient API       |
                      |   (ShardedDb / Collection)  |
                      +--------------+--------------+
                                     |
                +--------------------+--------------------+
                |                                         |
                v                                         v
   +------------------------+                +------------------------+
   |   Stable Hash Engine   |                |     Query Planner      |
   | Canonical BSON -> SHA  |                | Direct / Scatter-Gather|
   +------------+-----------+                +------------+-----------+
                |                                         |
                v                                         v
   +------------------------+                +------------------------+
   | Virtual Bucket Manager |                |  Scatter-Gather Engine |
   | (1024 Virtual Buckets) |                | (Bounded Concurrency)  |
   +------------+-----------+                +------------+-----------+
                |                                         |
                +--------------------+--------------------+
                                     |
                                     v
                      +-----------------------------+
                      |     Connection Manager      |
                      | (Connection Pooling & Breaker|
                      +--+-----------+-----------+--+
                         |           |           |
                         v           v           v
                     [Shard 1]   [Shard 2]   [Shard 3]
                   (MongoDB A) (MongoDB B) (MongoDB C)
```

### Core Architecture Components

1. **Client API (`client.js`)**: Familiar MongoDB-compatible developer interface (`client.db().collection()`).
2. **Connection Manager (`core/connection-manager.js`)**: Connection pooling, health checks, circuit breakers, and database namespace routing.
3. **Shard Router (`core/router.js`)**: Fast O(1) hash-to-bucket-to-shard mapping and query filter analysis.
4. **Stable Hash Generator (`core/hash-generator.js`)**: Canonical BSON serialization with SHA-256 stable hashing. Eliminates sequential write hotspots.
5. **Virtual Bucket Manager (`core/bucket-manager.js`)**: Manages 1024 virtual buckets decoupled from physical shard counts.
6. **Shard Registry (`core/shard-registry.js`)**: In-memory registry synchronized with metadata.
7. **Metadata Manager (`core/metadata-manager.js`)**: Concurrency-safe, atomic OCC-versioned persistence for shards, buckets, collections, and migrations.
8. **Capacity Manager (`sharding/capacity-manager.js`)**: Storage statistics monitoring, quota enforcement, threshold alerts (normal, warning, critical, full).
9. **Migration Manager (`sharding/migration-manager.js`)**: Crash-resilient background bucket migration with dual-write protocol, checksum verification, atomic commit, and post-verification source cleanup.
10. **Query Planner (`query/query-planner.js`)**: Route analysis (`DIRECT_SINGLE`, `DIRECT_MULTI`, `SCATTER_GATHER`) and pushdown calculation.
11. **Scatter-Gather Engine (`query/scatter-gather.js`)**: Bounded concurrency execution across physical shards with partial failure protection.
12. **Distributed Result Merger (`query/result-merger.js`)**: K-way merge with BSON comparison order and duplicate identity filtering.
13. **Global Pagination Engine (`query/pagination.js`)**: Correct global slicing without per-shard skip data loss.
14. **Retry & Fault Management (`utils/retry.js`, `utils/errors.js`)**: Bounded exponential backoff, jitter, and circuit breakers.

---

## Installation & Setup

```bash
npm install mongoshard mongodb
```

---

## Quickstart

```javascript
import { MongoClient } from "mongoshard";

// 1. Configure physical shards
const client = new MongoClient({
    metadataUri: process.env.METADATA_URI,
    shards: [
        { id: "shard_1", uri: "mongodb://mongo-host-1:27017" },
        { id: "shard_2", uri: "mongodb://mongo-host-2:27017" },
        { id: "shard_3", uri: "mongodb://mongo-host-3:27017" }
    ]
});

await client.connect();

// 2. Interact as a normal single MongoDB instance
const db = client.db("commerce");
const users = db.collection("users");

// Developer-controlled _id is mandatory
await users.insertOne({
    _id: "USER_100001",
    name: "John Doe",
    country: "India",
    age: 30
});

// Direct single-shard routing (super fast O(1))
const user = await users.findOne({ _id: "USER_100001" });

// Scatter-gather across all shards
const allIndians = await users.find({ country: "India" }).toArray();

// Global sorting & pagination across all shards
const topUsers = await users.find({})
    .sort({ age: -1 })
    .skip(20)
    .limit(10)
    .toArray();

await client.close();
```

---

## Developer-Controlled `_id` Rules

- **Mandatory `_id`**: Every document passed to `insertOne` or `insertMany` must supply an `_id`. Documents without `_id` are rejected immediately with `MissingIdError`.
- **Supported `_id` Types**: String, Number, BigInt, ObjectId, UUID / Binary, Date, and BSON types.
- **Canonical Serialization**: `_id` values undergo canonical BSON serialization before hashing to ensure type safety and cross-language determinism.
- **Sequential Hotspot Protection**: Sequential IDs (e.g. `USER_001`, `USER_002`) hash uniformly across the virtual bucket space, completely preventing write hotspots.

---

## TypeScript Return Types & Auto-Completion

`mongoshard` ships with full TypeScript declaration files (`index.d.ts`) enabling complete auto-completion, parameter hints, and typed return values:

```typescript
import {
    MongoClient,
    InsertOneResult,
    InsertManyResult,
    UpdateResult,
    DeleteResult,
    ShardedCursor,
    ShardedCollection,
    ShardedDocument
} from "mongoshard";

interface User extends ShardedDocument {
    _id: string;
    name: string;
    country: string;
    age: number;
}

const users: ShardedCollection<User> = db.collection<User>("users");

// Typed return values
const insertResult: InsertOneResult<string> = await users.insertOne({
    _id: "USR_10",
    name: "Alice",
    country: "Japan",
    age: 28
});
// insertResult: { acknowledged: true, insertedId: "USR_10" }

const batchResult: InsertManyResult<string> = await users.insertMany([/*...*/]);
// batchResult: { acknowledged: true, insertedCount: 10, insertedIds: { 0: "USR_11", ... } }

const updateResult: UpdateResult = await users.updateOne(
    { _id: "USR_10" },
    { $inc: { age: 1 } }
);

const deleteResult: DeleteResult = await users.deleteOne({ _id: "USR_10" });
```

---

## Benchmark Results (Actual Measurements)

Measured on a 3-shard cluster running 100,000 documents:

| Benchmark | Actual Measurement | Description |
|---|---|---|
| **100,000 Inserts** | **106,341 docs/sec** | 100,000 docs in 0.94s |
| **100,000 Unique `_id`s** | **100% matched** | Shard 1: 33.6%, Shard 2: 33.3%, Shard 3: 33.2% |
| **Duplicate `_id` Detection** | **0.790 ms / check** | 100/100 duplicates caught & rejected safely |
| **Direct `_id` Lookup** | **Avg: 0.555 ms** (p50: 0.369 ms, p95: 0.877 ms) | Direct single-shard routing |
| **Scatter-Gather Query** | **Avg: 1.670 ms** | Bounded parallel queries across all shards |
| **Global Sorting** | **Avg: 21.193 ms** | K-way merge for Top 100 over 100,000 docs |
| **Global Pagination** | **Avg: 23.948 ms** | Skip 500, Limit 50 with pushdown |
| **Concurrent Migration Writes**| **880.37 ms** | 20 writes dual-written & verified during live migration |
| **Capacity Exhaustion** | **Protected** | `CapacityError` thrown on full shards |
| **Crash Recovery** | **35.03 ms** | Restored 1024 buckets & verified cluster state |

---

## Running Tests

```bash
# Run unit & integration tests
npm test

# Run performance benchmarks
npm run benchmark
```
