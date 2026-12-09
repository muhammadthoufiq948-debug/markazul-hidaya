import { MongoClient, type Collection } from 'mongodb';
import type { SchoolDB } from '@/types/school';

export interface AppStateDoc {
  _id: string;
  data: SchoolDB;
  createdAt?: Date;
  updatedAt?: Date;
  updatedBy?: { id: string; role: string };
}

declare global {
  // Preserve client promise across Next.js HMR reloads in dev mode
  // eslint-disable-next-line no-var
  var _mongoClientPromise: Promise<MongoClient> | undefined;
}

export class MongoConfigError extends Error {
  statusCode = 503;
}

function getClientPromise(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new MongoConfigError('MONGODB_URI is not configured in Vercel environment variables.');
  }

  if (!global._mongoClientPromise) {
    const client = new MongoClient(uri, {
      maxPoolSize: 5,
      serverSelectionTimeoutMS: 10000,
      family: 4,
    });
    global._mongoClientPromise = client.connect().catch((err) => {
      global._mongoClientPromise = undefined;
      throw err;
    });
  }
  return global._mongoClientPromise;
}

export async function getCollection(): Promise<Collection<AppStateDoc>> {
  const client = await getClientPromise();
  const dbName = process.env.MONGODB_DB_NAME || 'markazul_hidaya';
  const collectionName = process.env.MONGODB_COLLECTION || 'app_state';
  return client.db(dbName).collection<AppStateDoc>(collectionName);
}
