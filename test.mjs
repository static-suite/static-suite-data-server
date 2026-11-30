/* eslint-disable */
import v8 from 'v8';
import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import fg from 'fast-glob';

const DATA_DIR =
  '/home/alberto/www/natgeo/natgeo-global-sites/static/fr/data/prod';
const CACHE = 'cache.bin';
// const CACHE = `${DATA_DIR}/cache.bin`;

const parseAllJsonFiles = async () => {
  const files = await fg(['**/*.json'], {
    cwd: DATA_DIR,
    absolute: true,
  });

  const data = {};
  const addPromises = files.map(async file => {
    const content = await fsPromises.readFile(file, {
      encoding: 'utf8',
      flag: 'r',
    });

    const json = JSON.parse(content);
    data[file] = json;
  });
  await Promise.all(addPromises);

  return data;
};

const load = async () => {
  if (fs.existsSync(CACHE)) {
    return v8.deserialize(fs.readFileSync(CACHE));
  }
  const data = await parseAllJsonFiles();
  fs.writeFileSync(CACHE, v8.serialize(data));
  return data;
};

const data = await load();

console.log(Object.keys(data).length);
