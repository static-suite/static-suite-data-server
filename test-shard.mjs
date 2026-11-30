/* eslint-disable */
// const fs = require('fs/promises');
// const path = require('path');
// const v8 = require('v8');
// const fg = require('fast-glob');

import fs from 'fs/promises';
import path from 'path';
import v8 from 'v8';
import crypto from 'crypto';
import fg from 'fast-glob';

const SHARDS = 64; // ~8MB per shard at 500MB total
const CACHE_DIR = './.cache';
const FORMAT = `${process.version}:${SHARDS}:1`; // bump the trailing number if your data shape changes

function shardOf(file) {
  return (
    crypto.createHash('sha1').update(file).digest().readUInt32BE(0) % SHARDS
  );
}

const shardPath = i =>
  path.join(CACHE_DIR, `shard-${String(i).padStart(3, '0')}.bin`);

async function readShard(i) {
  try {
    const obj = v8.deserialize(await fs.readFile(shardPath(i)));
    return obj.format === FORMAT ? obj.entries : new Map();
  } catch {
    return new Map(); // missing or corrupt: treat as empty
  }
}

async function writeShard(i, entries) {
  const buf = v8.serialize({ format: FORMAT, entries });
  const tmp = `${shardPath(i)}.${process.pid}.tmp`;
  await fs.writeFile(tmp, buf);
  await fs.rename(tmp, shardPath(i)); // atomic replace
}

/**
 * files: array of absolute paths
 * returns Map<path, parsedData>
 */
async function loadAll(files) {
  await fs.mkdir(CACHE_DIR, { recursive: true });

  const byShard = Array.from({ length: SHARDS }, () => []);
  for (const f of files) byShard[shardOf(f)].push(f);

  const result = new Map();

  for (let i = 0; i < SHARDS; i++) {
    const cached = await readShard(i); // Map<path, {mtimeMs, size, data}>
    const fresh = new Map();
    let dirty = cached.size !== byShard[i].length; // catches deletions

    for (const f of byShard[i]) {
      const st = await fs.stat(f);
      let entry = cached.get(f);

      if (!entry || entry.mtimeMs !== st.mtimeMs || entry.size !== st.size) {
        const text = await fs.readFile(f, 'utf8');
        entry = { mtimeMs: st.mtimeMs, size: st.size, data: JSON.parse(text) };
        dirty = true;
      }

      fresh.set(f, entry);
      result.set(f, entry.data); // same object reference, no duplication
    }

    if (dirty) await writeShard(i, fresh);
    // `cached` and `fresh` go out of scope here, so only the shard's
    // buffer and wrapper maps are ever extra; the data itself lives in `result`
  }

  return result;
}

const files = await fg(['**/*.json'], {
  cwd: '/home/alberto/www/natgeo/natgeo-global-sites/static/fr/data/prod',
  absolute: true,
});

const data = await loadAll(files);

console.log(data.size);
