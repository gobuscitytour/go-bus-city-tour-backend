import mongoose from 'mongoose';
import { env } from './env.js';

mongoose.set('strictQuery', true);

export function isDbConnected() {
  return mongoose.connection.readyState === 1;
}

export async function connectDb() {
  if (!env.dbConfigured) return false;
  mongoose.connection.on('connected', () => console.log('[db] connected'));
  mongoose.connection.on('disconnected', () => console.warn('[db] disconnected'));
  mongoose.connection.on('error', (err) => console.error('[db] error:', err.message));
  try {
    await mongoose.connect(env.MONGODB_URI, {
      dbName: env.MONGODB_DB || undefined,
      serverSelectionTimeoutMS: 10000,
      maxPoolSize: 10,
      autoIndex: true,
    });
    return true;
  } catch (err) {
    console.error('[db] initial connection failed:', err.message);
    return false;
  }
}

export async function disconnectDb() {
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
}
