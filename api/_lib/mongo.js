const { MongoClient } = require('mongodb');

let clientPromise;
async function getCollection() {
  if (!process.env.MONGODB_URI) {
    const err = new Error('MONGODB_URI is not configured in Vercel environment variables.');
    err.statusCode = 503;
    throw err;
  }
  if (!clientPromise) {
    const client = new MongoClient(process.env.MONGODB_URI, {
      maxPoolSize: 5,
      serverSelectionTimeoutMS: 10000
    });
    clientPromise = client.connect().catch((err) => {
      clientPromise = null;
      throw err;
    });
  }
  const client = await clientPromise;
  const dbName = process.env.MONGODB_DB_NAME || 'markazul_hidaya';
  const collectionName = process.env.MONGODB_COLLECTION || 'app_state';
  return client.db(dbName).collection(collectionName);
}

module.exports = { getCollection };
