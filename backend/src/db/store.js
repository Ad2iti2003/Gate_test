/**
 * Zero-setup persistent JSON database mirroring all 14 MongoDB collections.
 * Data persists across server restarts in backend/data/db.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { COLLECTIONS } from './mongooseModels.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../../data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

let state = null;

function emptyDb() {
  const obj = { _meta: { version: '2.0', defaultSyllabusVersion: 'GATE_2027', updatedAt: new Date().toISOString() } };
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
  saveDb();
  return state;
}

export function getDb() {
  if (!state) return loadDb();
  return state;
}

export function saveDb() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  state._meta = {
    ...(state._meta || {}),
    defaultSyllabusVersion: 'GATE_2027',
    updatedAt: new Date().toISOString(),
  };
  fs.writeFileSync(DB_FILE, JSON.stringify(state, null, 2), 'utf-8');
}

export function resetDb(newState) {
  state = newState;
  saveDb();
  return state;
}

export function dbFileExists() {
  return fs.existsSync(DB_FILE);
}
