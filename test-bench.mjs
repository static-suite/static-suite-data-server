/* eslint-disable */
import fs from 'fs';
import { serialize, deserialize } from 'v8';
import { pack, unpack } from 'msgpackr';

function bench(name, enc, dec, data) {
  const t0 = process.hrtime.bigint();
  const buf = enc(data);
  const t1 = process.hrtime.bigint();
  dec(buf);
  const t2 = process.hrtime.bigint();
  console.log(name, {
    encodeMs: Number(t1 - t0) / 1e6,
    decodeMs: Number(t2 - t1) / 1e6,
    sizeMB: (buf.length / 1e6).toFixed(1),
  });
}

const data = fs.readFileSync('.cache/shard-000.bin');

// data = one representative shard's worth of parsed objects
/* bench(
  'json',
  d => Buffer.from(JSON.stringify(d)),
  b => JSON.parse(b),
  data,
); */
bench('v8', serialize, deserialize, data);
bench('msgpackr', pack, unpack, data);
