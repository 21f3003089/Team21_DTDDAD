import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dataDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../data");
const dbFile = path.join(dataDir, "db.json");

const seed = {
  profile: null,
  roadmap: null,
  ideas: [],
  projects: [],
  practices: [],
  actions: [],
  rewards: { coins: 120, streak: 6, badges: ["Week in Motion"] }
};

let writeQueue = Promise.resolve();

async function readDb() {
  try {
    return { ...structuredClone(seed), ...JSON.parse(await readFile(dbFile, "utf8")) };
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    await mkdir(dataDir, { recursive: true });
    await writeFile(dbFile, JSON.stringify(seed, null, 2));
    return structuredClone(seed);
  }
}

async function writeDb(db) {
  await mkdir(dataDir, { recursive: true });
  const temporary = `${dbFile}.tmp`;
  await writeFile(temporary, JSON.stringify(db, null, 2));
  await rename(temporary, dbFile);
}

export async function getState() {
  return readDb();
}

export async function updateState(mutator) {
  let result;
  writeQueue = writeQueue.then(async () => {
    const db = await readDb();
    result = await mutator(db);
    await writeDb(db);
  });
  await writeQueue;
  return result;
}

export async function resetState() {
  writeQueue = writeQueue.then(() => writeDb(structuredClone(seed)));
  await writeQueue;
  return structuredClone(seed);
}

export function id(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
