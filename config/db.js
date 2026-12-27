import mongoose from 'mongoose';
import { attachDatabasePool } from '@vercel/functions';
import { env } from './env.js';

mongoose.set('strictQuery', true);

export function isDbConnected() {
  return mongoose.connection.readyState === 1;
}

const STATES = ['disconnected', 'connected', 'connecting', 'disconnecting'];
const RETRY_MS = 15000;
let retryTimer = null;
let stopping = false;

/** Live check: is MongoDB configured, what state is the connection in, and does it answer a ping? */
export async function dbStatus() {
  const { connection } = mongoose;
  const status = { configured: env.dbConfigured, state: STATES[connection.readyState] ?? 'disconnected', connected: false };
  if (!isDbConnected()) return status;
  const started = performance.now();
  let timer;
  try {
    await Promise.race([
      connection.db.admin().ping(),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('ping timed out')), 3000); }),
    ]);
    status.connected = true;
    status.name = connection.name;
    status.pingMs = Math.round(performance.now() - started);
  } catch {
    status.state = 'not responding';
  } finally {
    clearTimeout(timer);
  }
  return status;
}

// Plain-language hint for the usual MongoDB Atlas setup mistakes.
function hint(message) {
  if (/auth|bad credentials/i.test(message)) return 'check the username and password in MONGODB_URI (special characters must be URL-encoded).';
  if (/whitelist|IP|timed out|Server selection/i.test(message)) return 'in MongoDB Atlas open Network Access and allow your IP address.';
  if (/ENOTFOUND|querySrv|EBADNAME/i.test(message)) return 'check the cluster address in MONGODB_URI and your internet connection.';
  if (/scheme|Invalid connection string|URI/i.test(message)) return 'MONGODB_URI must start with mongodb:// or mongodb+srv://.';
  return 'check MONGODB_URI in backend/.env.';
}

async function tryConnect() {
  console.log('[db] connecting to MongoDB...');
  try {
    await mongoose.connect(env.MONGODB_URI, {
      dbName: env.MONGODB_DB || undefined,
      serverSelectionTimeoutMS: 10000,
      maxPoolSize: 10,
      autoIndex: true,
    });
    return true;
  } catch (err) {
    console.error(`[db] MongoDB NOT connected: ${err.message}`);
    console.error(`[db] hint: ${hint(err.message)}`);
    if (!stopping) {
      console.error(`[db] trying again in ${RETRY_MS / 1000}s`);
      retryTimer = setTimeout(tryConnect, RETRY_MS).unref();
    }
    return false;
  }
}

export async function connectDb() {
  if (!env.dbConfigured) return false;
  mongoose.connection.on('connected', () => console.log(`[db] MongoDB connected (database: ${mongoose.connection.name})`));
  mongoose.connection.on('disconnected', () => { if (!stopping) console.warn('[db] MongoDB disconnected'); });
  mongoose.connection.on('error', (err) => console.error('[db] error:', err.message));
  return tryConnect();
}

let opening = null;

/** Express middleware for Vercel: wait for the connection. Failures are left to the routes (503 db_unavailable). */
export async function ensureDb(_req, _res, next) {
  if (env.dbConfigured && !isDbConnected()) {
    opening ??= mongoose
      .connect(env.MONGODB_URI, { dbName: env.MONGODB_DB || undefined, serverSelectionTimeoutMS: 8000, maxPoolSize: 5, maxIdleTimeMS: 10000 })
      .then(() => attachDatabasePool(mongoose.connection.getClient()))
      .catch(async (err) => {
        console.error(`[db] MongoDB NOT connected: ${err.message}`);
        console.error(`[db] hint: ${hint(err.message)}`);
        await mongoose.disconnect().catch(() => {});
      })
      .finally(() => { opening = null; });
    await opening;
  }
  next();
}

export async function disconnectDb() {
  stopping = true;
  clearTimeout(retryTimer);
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
}
