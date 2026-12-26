/**
 * Real MongoDB persistence adapter using Mongoose.
 * Connects to MONGODB_URI (local MongoDB 8.2 by default or MongoDB Atlas URI)
 * and stores all 14 GATEPulse collections directly in MongoDB.
 */
import mongoose from 'mongoose';
import { COLLECTIONS } from './mongooseModels.js';

const PRIMARY_KEYS = {
  users: 'userId',
  exams: 'code',
  syllabus: (d) => `${d.syllabusVersion}::${d.paper}`,
  subjects: 'subjectId',
  topics: 'topicId',
  questions: 'questionId',
  solutions: 'solutionId',
  mockTests: 'testId',
  testQuestions: (d) => `${d.testId}::${d.order}`,
  testAttempts: 'attemptId',
  responses: (d) => `${d.attemptId}::${d.questionId}`,
  results: 'resultId',
  bookmarks: 'bookmarkId',
  reports: 'reportId',
};

const models = {};
let connected = false;
let activeUri = null;
let syncing = false;
let syncQueued = null;

function getDocKey(col, doc) {
  const pk = PRIMARY_KEYS[col];
  if (typeof pk === 'function') return pk(doc);
  if (pk && doc[pk] !== undefined && doc[pk] !== null) return String(doc[pk]);
  return null;
}

function getModel(col) {
  if (models[col]) return models[col];
  const schema = new mongoose.Schema(
    { _gpKey: { type: String, index: true } },
    { strict: false, versionKey: false, collection: col }
  );
  models[col] = mongoose.models[col] || mongoose.model(col, schema);
  return models[col];
}

export function isMongoConnected() {
  return connected && mongoose.connection.readyState === 1;
}

export function getMongoStatus() {
  return {
    connected: isMongoConnected(),
    dbName: isMongoConnected() ? mongoose.connection.name : null,
    host: isMongoConnected() ? mongoose.connection.host : null,
    uriMasked: activeUri ? activeUri.replace(/\/\/[^@]+@/, '//***:***@') : null,
  };
}

export async function connectMongo(uri) {
  const targetUri = uri || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/gatepulse';
  activeUri = targetUri;
  try {
    await mongoose.connect(targetUri, { serverSelectionTimeoutMS: 4000 });
    connected = true;
    for (const col of COLLECTIONS) {
      getModel(col);
    }
    console.log(`[MongoDB] Connected to ${mongoose.connection.host}/${mongoose.connection.name}`);
    return true;
  } catch (err) {
    connected = false;
    console.warn(`[MongoDB] Unavailable (${err.message}). Falling back to local JSON store.`);
    return false;
  }
}

export async function loadAllFromMongo() {
  if (!isMongoConnected()) return null;
  const loaded = {
    _meta: { version: '2.0', defaultSyllabusVersion: 'GATE_2027', updatedAt: new Date().toISOString() },
  };
  let totalDocs = 0;
  for (const col of COLLECTIONS) {
    const Model = getModel(col);
    const docs = await Model.find({}).lean();
    loaded[col] = docs.map(({ _id, _gpKey, ...rest }) => rest);
    totalDocs += docs.length;
  }
  return totalDocs > 0 ? loaded : null;
}

async function performSync(stateSnapshot) {
  if (!isMongoConnected()) return;
  for (const col of COLLECTIONS) {
    const Model = getModel(col);
    const list = Array.isArray(stateSnapshot[col]) ? stateSnapshot[col] : [];
    const keyedDocs = list
      .map((item) => {
        const key = getDocKey(col, item);
        return key ? { ...item, _gpKey: key } : null;
      })
      .filter(Boolean);

    if (keyedDocs.length === 0) {
      await Model.deleteMany({});
      continue;
    }

    const keys = keyedDocs.map((d) => d._gpKey);
    const ops = keyedDocs.map((doc) => ({
      replaceOne: {
        filter: { _gpKey: doc._gpKey },
        replacement: doc,
        upsert: true,
      },
    }));
    await Model.bulkWrite(ops, { ordered: false });
    await Model.deleteMany({ _gpKey: { $nin: keys } });
  }
}

export function scheduleMongoSync(state) {
  if (!isMongoConnected()) return;
  const snapshot = JSON.parse(JSON.stringify(state));
  syncQueued = snapshot;
  if (syncing) return;

  (async () => {
    syncing = true;
    try {
      while (syncQueued) {
        const next = syncQueued;
        syncQueued = null;
        await performSync(next);
      }
    } catch (err) {
      console.error('[MongoDB] Sync error:', err.message);
    } finally {
      syncing = false;
    }
  })();
}

export async function flushMongoSync(state) {
  if (!isMongoConnected()) return;
  await performSync(JSON.parse(JSON.stringify(state)));
}
