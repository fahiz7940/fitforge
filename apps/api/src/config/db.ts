import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import type { MongoMemoryServer } from 'mongodb-memory-server';
import { env } from './env';
import { logger } from './logger';

let memoryServer: MongoMemoryServer | null = null;

/**
 * Connects to MongoDB. When MONGODB_URI is empty (local dev / tests) an embedded mongod is started.
 * In dev its data is persisted under DATA_DIR/mongo; in tests it is ephemeral.
 */
export async function connectDb(): Promise<void> {
  mongoose.set('strictQuery', true);
  let uri = env.MONGODB_URI;
  if (!uri) {
    // Keep the downloaded mongod binary on the project drive (must be set before the package loads its config).
    process.env.MONGOMS_DOWNLOAD_DIR ??= path.join(env.DATA_DIR, '..', '.cache', 'mongodb-binaries');
    // Prefer a pre-extracted mongod (see README) to avoid a large download on first run.
    const localBinary = path.join(env.DATA_DIR, '..', '.cache', 'mongodb', 'bin', process.platform === 'win32' ? 'mongod.exe' : 'mongod');
    if (!process.env.MONGOMS_SYSTEM_BINARY && fs.existsSync(localBinary)) process.env.MONGOMS_SYSTEM_BINARY = localBinary;
    const { MongoMemoryServer: MMS } = await import('mongodb-memory-server');
    const persistent = !env.isTest;
    const dbPath = path.join(env.DATA_DIR, 'mongo');
    if (persistent) fs.mkdirSync(dbPath, { recursive: true });
    memoryServer = await MMS.create({
      instance: persistent ? { dbPath, storageEngine: 'wiredTiger', port: 27737 } : {},
    });
    uri = memoryServer.getUri('fitforge');
    if (!env.isTest) logger.info({ dbPath }, 'Using embedded MongoDB (set MONGODB_URI for Atlas)');
  }
  await mongoose.connect(uri, { autoIndex: true, maxPoolSize: 20 });
  if (!env.isTest) logger.info('MongoDB connected');
}

export async function disconnectDb(): Promise<void> {
  // The embedded server is stopped abruptly; flush pending writes to disk first so nothing is lost.
  if (memoryServer && !env.isTest) await mongoose.connection.db?.admin().command({ fsync: 1 }).catch(() => undefined);
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop();
  memoryServer = null;
}
