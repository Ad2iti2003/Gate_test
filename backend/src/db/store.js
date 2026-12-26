/**
 * Unified Database Store for GATEPulse.
 * Primary engine: MongoDB (via Mongoose + mongoAdapter.js).
 * Mirror/Fallback: backend/data/db.json (keeps instant local backup & zero-downtime fallback).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { COLLECTIONS } from './mongooseModels.js';
import {
  connectMongo,
  flushMongoSync,
  getMongoStatus,
  isMongoConnected,
  loadAllFromMongo,
  scheduleMongoSync,
} from './mongoAdapter.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../../data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

let state = null;

function emptyDb() {
  const obj = {
    _meta: { version: '2.0', defaultSyllabusVersion: 'GATE_2027', updatedAt: new Date().toISOString() },
  };
  for (const col of COLLECTIONS) {
    obj[col] = [];
  }
  return obj;
}

export function loadDb() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (fs.existsSync(DB_FILE)) {
    try {
      state = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
      for (const col of COLLECTIONS) {
        if (!Array.isArray(state[col])) state[col] = [];
      }
      return state;
    } catch {
      state = emptyDb();
      return state;
    }
  }
  state = emptyDb();
  writeJsonBackup();
  return state;
}

export async function initDatabase(seedFn) {
  // Always load local JSON backup first so we can migrate seamlessly into MongoDB
  const localData = loadDb();
  const ok = await connectMongo();

  if (ok) {
    const mongoData = await loadAllFromMongo();
    if (mongoData) {
      state = mongoData;
      writeJsonBackup();
      console.log(
        `[MongoDB] Loaded live data (${state.users.length} users, ${state.questions.length} questions, ${state.mockTests.length} tests, ${state.results.length} results)`
      );
      return state;
    }
    // MongoDB is empty — migrate existing local JSON data (or seed fresh!) into MongoDB
    if (localData.questions.length > 0) {
      state = localData;
    } else if (typeof seedFn === 'function') {
      state = seedFn();
    }
    await flushMongoSync(state);
    writeJsonBackup();
    console.log(
      `[MongoDB] Migrated initial dataset into MongoDB (${state.users.length} users, ${state.questions.length} questions, ${state.mockTests.length} tests)`
    );
    return state;
  }

  // Fallback to local JSON store if MongoDB service is unreachable
  if (state.questions.length === 0 && typeof seedFn === 'function') {
    state = seedFn();
    writeJsonBackup();
  }
  return state;
}

function writeJsonBackup() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  state._meta = {
    ...(state._meta || {}),
    defaultSyllabusVersion: 'GATE_2027',
    storageEngine: isMongoConnected() ? 'mongodb' : 'json-file',
    updatedAt: new Date().toISOString(),
  };
  fs.writeFileSync(DB_FILE, JSON.stringify(state, null, 2), 'utf-8');
}

export function getDb() {
  if (!state) return loadDb();
  return state;
}

export function saveDb() {
  writeJsonBackup();
  scheduleMongoSync(state);
}

export function resetDb(newState) {
  state = newState;
  writeJsonBackup();
  scheduleMongoSync(state);
  return state;
}

export function dbFileExists() {
  return fs.existsSync(DB_FILE);
}

export function getStorageStatus() {
  const mongo = getMongoStatus();
  return {
    engine: mongo.connected ? 'mongodb' : 'json-file',
    mongo,
    backupFile: 'backend/data/db.json',
  };
}
