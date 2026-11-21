import { MongoClient } from '../../modules/database/index.js';
import env from './env.js';

let clientInstance = null;
let dbInstance = null;

/**
 * Initializes and connects to the sharded MongoDB cluster using MongoShard module
 */
export async function connectDatabase() {
  if (dbInstance) return dbInstance;

  clientInstance = new MongoClient({
    metadataUri: env.MONGODB_URI,
    metadataDbName: '__shard_metadata',
    shards: [
      { id: 'shard_1', uri: env.MONGODB_URI, dbPrefix: 'shard1_' },
      { id: 'shard_2', uri: env.MONGODB_URI, dbPrefix: 'shard2_' },
      { id: 'shard_3', uri: env.MONGODB_URI, dbPrefix: 'shard3_' },
    ]
  });

  await clientInstance.connect();
  dbInstance = clientInstance.db(env.DB_NAME);
  console.log(`[Database] Connected to MongoShard cluster successfully (DB: ${env.DB_NAME})`);
  return dbInstance;
}

/**
 * Get active ShardedDatabase instance
 */
export function getDb() {
  if (!dbInstance) {
    throw new Error('Database not connected. Call connectDatabase() first.');
  }
  return dbInstance;
}

/**
 * Get files collection accessor
 */
export function getFilesCollection() {
  return getDb().collection('files');
}

/**
 * Get folders collection accessor
 */
export function getFoldersCollection() {
  return getDb().collection('folders');
}

/**
 * Gracefully close database connection
 */
export async function closeDatabase() {
  if (clientInstance) {
    await clientInstance.close();
    clientInstance = null;
    dbInstance = null;
    console.log('[Database] MongoShard cluster connections closed.');
  }
}
