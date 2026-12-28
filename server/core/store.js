'use strict';

const fs = require('node:fs');
const path = require('node:path');

/**
 * Isolated per-module JSON persistence store.
 * Each module ONLY reads/writes its own data.json file to avoid merge & data conflicts.
 */
function createModuleStore(moduleDir, seedFactory) {
  const dataPath = path.join(moduleDir, 'data.json');
  let cache = null;

  function load() {
    if (cache) return cache;
    if (fs.existsSync(dataPath)) {
      try {
        cache = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
        return cache;
      } catch (_err) {
        // Recover from corrupted file using seedFactory
      }
    }
    cache = seedFactory();
    save();
    return cache;
  }

  function save() {
    const tmpPath = `${dataPath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(cache, null, 2), 'utf8');
    fs.renameSync(tmpPath, dataPath);
  }

  function read() {
    return load();
  }

  function update(mutator) {
    const data = load();
    const result = mutator(data);
    save();
    return result;
  }

  function reset() {
    cache = seedFactory();
    save();
    return cache;
  }

  return { dataPath, read, update, reset };
}

module.exports = { createModuleStore };
