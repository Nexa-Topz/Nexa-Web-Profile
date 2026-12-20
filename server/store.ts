import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { MongoClient, type Db } from 'mongodb';
import { DEFAULT_PORTFOLIO_CONFIG } from '../src/data/defaults.ts';
import type { ContactMessage, MediaAsset, PortfolioConfig } from '../src/types/portfolio.ts';

interface StoredMediaDoc {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  dataBase64: string;
  createdAt: string;
}

interface LocalStoreFile {
  portfolio: PortfolioConfig;
  adminHash: string | null;
  messages: ContactMessage[];
  media: StoredMediaDoc[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const LOCAL_FILE = path.join(DATA_DIR, 'store.json');

let mongoClient: MongoClient | null = null;
let mongoDb: Db | null = null;
let mongoDbName: string | null = null;
let initialized = false;

function cloneDefaults(): PortfolioConfig {
  return JSON.parse(JSON.stringify(DEFAULT_PORTFOLIO_CONFIG)) as PortfolioConfig;
}

function ensureLocalStore(): LocalStoreFile {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(LOCAL_FILE)) {
    const initial: LocalStoreFile = {
      portfolio: cloneDefaults(),
      adminHash: null,
      messages: [],
      media: [],
    };
    fs.writeFileSync(LOCAL_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(LOCAL_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<LocalStoreFile>;
    return {
      portfolio: parsed.portfolio ? parsed.portfolio : cloneDefaults(),
      adminHash: typeof parsed.adminHash === 'string' ? parsed.adminHash : null,
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      media: Array.isArray(parsed.media) ? parsed.media : [],
    };
  } catch {
    return {
      portfolio: cloneDefaults(),
      adminHash: null,
      messages: [],
      media: [],
    };
  }
}

function writeLocalStore(data: LocalStoreFile): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(LOCAL_FILE, JSON.stringify(data, null, 2), 'utf8');
}

export async function initStore(): Promise<void> {
  if (initialized) return;
  initialized = true;

  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    ensureLocalStore();
    return;
  }

  try {
    const dbName = process.env.MONGODB_DB_NAME?.trim() || 'nexatop_portfolio';
    const client = new MongoClient(uri, {
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
    });
    await client.connect();
    mongoClient = client;
    mongoDb = client.db(dbName);
    mongoDbName = dbName;

    // Seed initial portfolio config if collection is empty
    const configCol = mongoDb.collection<{ _id: string; data: PortfolioConfig }>('portfolio_config');
    const existing = await configCol.findOne({ _id: 'primary' });
    if (!existing) {
      await configCol.insertOne({ _id: 'primary', data: cloneDefaults() });
    }
    console.log(`[store] Connected to MongoDB database "${dbName}"`);
  } catch (err) {
    console.error('[store] MongoDB connection failed, falling back to local file store:', (err as Error).message);
    mongoClient = null;
    mongoDb = null;
    mongoDbName = null;
    ensureLocalStore();
  }
}

export function getStoreInfo(): {
  engine: 'mongodb' | 'local-file';
  connected: boolean;
  dbName: string | null;
} {
  if (mongoDb) {
    return { engine: 'mongodb', connected: true, dbName: mongoDbName };
  }
  return { engine: 'local-file', connected: false, dbName: null };
}

export async function getPortfolioConfig(): Promise<PortfolioConfig> {
  if (mongoDb) {
    const doc = await mongoDb
      .collection<{ _id: string; data: PortfolioConfig }>('portfolio_config')
      .findOne({ _id: 'primary' });
    return doc?.data ?? cloneDefaults();
  }
  return ensureLocalStore().portfolio;
}

export async function savePortfolioConfig(config: PortfolioConfig): Promise<PortfolioConfig> {
  const next: PortfolioConfig = {
    ...config,
    updatedAt: new Date().toISOString(),
  };
  if (mongoDb) {
    await mongoDb
      .collection<{ _id: string; data: PortfolioConfig }>('portfolio_config')
      .updateOne({ _id: 'primary' }, { $set: { data: next } }, { upsert: true });
    return next;
  }
  const store = ensureLocalStore();
  store.portfolio = next;
  writeLocalStore(store);
  return next;
}

export async function resetPortfolioConfig(): Promise<PortfolioConfig> {
  return savePortfolioConfig(cloneDefaults());
}

export async function getAdminHash(): Promise<string | null> {
  if (mongoDb) {
    const doc = await mongoDb
      .collection<{ _id: string; hash: string }>('auth_settings')
      .findOne({ _id: 'owner' });
    return doc?.hash ?? null;
  }
  return ensureLocalStore().adminHash;
}

export async function setAdminHash(hash: string): Promise<void> {
  if (mongoDb) {
    await mongoDb
      .collection<{ _id: string; hash: string }>('auth_settings')
      .updateOne({ _id: 'owner' }, { $set: { hash } }, { upsert: true });
    return;
  }
  const store = ensureLocalStore();
  store.adminHash = hash;
  writeLocalStore(store);
}

export async function createMessage(input: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<ContactMessage> {
  const doc: ContactMessage = {
    id: crypto.randomUUID(),
    name: input.name,
    email: input.email,
    subject: input.subject,
    message: input.message,
    createdAt: new Date().toISOString(),
    read: false,
  };
  if (mongoDb) {
    await mongoDb.collection<ContactMessage>('messages').insertOne({ ...doc });
    return doc;
  }
  const store = ensureLocalStore();
  store.messages.unshift(doc);
  if (store.messages.length > 200) {
    store.messages = store.messages.slice(0, 200);
  }
  writeLocalStore(store);
  return doc;
}

export async function listMessages(): Promise<ContactMessage[]> {
  if (mongoDb) {
    return mongoDb
      .collection<ContactMessage>('messages')
      .find({}, { projection: { _id: 0 } })
      .sort({ createdAt: -1 })
      .limit(200)
      .toArray();
  }
  return ensureLocalStore().messages;
}

export async function markMessageRead(id: string, read: boolean): Promise<boolean> {
  if (mongoDb) {
    const res = await mongoDb.collection<ContactMessage>('messages').updateOne({ id }, { $set: { read } });
    return res.matchedCount > 0;
  }
  const store = ensureLocalStore();
  const target = store.messages.find((m) => m.id === id);
  if (!target) return false;
  target.read = read;
  writeLocalStore(store);
  return true;
}

export async function deleteMessage(id: string): Promise<boolean> {
  if (mongoDb) {
    const res = await mongoDb.collection<ContactMessage>('messages').deleteOne({ id });
    return res.deletedCount > 0;
  }
  const store = ensureLocalStore();
  const prevLen = store.messages.length;
  store.messages = store.messages.filter((m) => m.id !== id);
  if (store.messages.length === prevLen) return false;
  writeLocalStore(store);
  return true;
}

export async function saveMedia(input: {
  name: string;
  mimeType: string;
  buffer: Buffer;
}): Promise<MediaAsset> {
  const id = crypto.randomBytes(10).toString('hex');
  const createdAt = new Date().toISOString();
  const doc: StoredMediaDoc = {
    id,
    name: input.name,
    mimeType: input.mimeType,
    sizeBytes: input.buffer.length,
    dataBase64: input.buffer.toString('base64'),
    createdAt,
  };
  if (mongoDb) {
    await mongoDb.collection<StoredMediaDoc>('uploaded_media').insertOne({ ...doc });
  } else {
    const store = ensureLocalStore();
    store.media.unshift(doc);
    if (store.media.length > 50) {
      store.media = store.media.slice(0, 50);
    }
    writeLocalStore(store);
  }
  return {
    id: doc.id,
    name: doc.name,
    mimeType: doc.mimeType,
    sizeBytes: doc.sizeBytes,
    url: `/api/media/${doc.id}`,
    createdAt: doc.createdAt,
  };
}

export async function listMedia(): Promise<MediaAsset[]> {
  if (mongoDb) {
    const docs = await mongoDb
      .collection<StoredMediaDoc>('uploaded_media')
      .find({}, { projection: { _id: 0, dataBase64: 0 } })
      .sort({ createdAt: -1 })
      .limit(50)
      .toArray();
    return docs.map((d) => ({
      id: d.id,
      name: d.name,
      mimeType: d.mimeType,
      sizeBytes: d.sizeBytes,
      url: `/api/media/${d.id}`,
      createdAt: d.createdAt,
    }));
  }
  return ensureLocalStore().media.map((d) => ({
    id: d.id,
    name: d.name,
    mimeType: d.mimeType,
    sizeBytes: d.sizeBytes,
    url: `/api/media/${d.id}`,
    createdAt: d.createdAt,
  }));
}

export async function getMediaBinary(
  id: string,
): Promise<{ mimeType: string; buffer: Buffer; name: string } | null> {
  if (!/^[a-f0-9]{16,32}$/.test(id)) return null;
  if (mongoDb) {
    const doc = await mongoDb
      .collection<StoredMediaDoc>('uploaded_media')
      .findOne({ id }, { projection: { _id: 0 } });
    if (!doc) return null;
    return {
      mimeType: doc.mimeType,
      buffer: Buffer.from(doc.dataBase64, 'base64'),
      name: doc.name,
    };
  }
  const doc = ensureLocalStore().media.find((m) => m.id === id);
  if (!doc) return null;
  return {
    mimeType: doc.mimeType,
    buffer: Buffer.from(doc.dataBase64, 'base64'),
    name: doc.name,
  };
}

export async function deleteMedia(id: string): Promise<boolean> {
  if (!/^[a-f0-9]{16,32}$/.test(id)) return false;
  if (mongoDb) {
    const res = await mongoDb.collection<StoredMediaDoc>('uploaded_media').deleteOne({ id });
    return res.deletedCount > 0;
  }
  const store = ensureLocalStore();
  const prevLen = store.media.length;
  store.media = store.media.filter((m) => m.id !== id);
  if (store.media.length === prevLen) return false;
  writeLocalStore(store);
  return true;
}

export async function closeStore(): Promise<void> {
  if (mongoClient) {
    await mongoClient.close().catch(() => undefined);
    mongoClient = null;
    mongoDb = null;
  }
}
