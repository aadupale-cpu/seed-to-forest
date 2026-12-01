const BASE_URL = (import.meta.env?.BASE_URL || './').replace(/\/?$/, '/');

export function assetUrl(relativePath) {
  const clean = relativePath.replace(/^\/+/, '');
  return `${BASE_URL}assets/${clean}`;
}

async function fetchJson(relativePath) {
  const res = await fetch(assetUrl(relativePath));
  if (!res.ok) {
    throw new Error(`Failed to load ${relativePath}: ${res.status}`);
  }
  return res.json();
}

let corePromise = null;
let forestPromise = null;

export function loadCoreData() {
  if (!corePromise) {
    corePromise = Promise.all([
      fetchJson('data/manifest.json'),
      fetchJson('data/plants_layout.json'),
    ]).then(([manifest, plantsLayout]) => ({
      manifest,
      plantsLayout,
    }));
  }
  return corePromise;
}

export function loadForestData() {
  if (!forestPromise) {
    forestPromise = fetchJson('data/forest_layout.json');
  }
  return forestPromise;
}

export function loadAllData() {
  return Promise.all([loadCoreData(), loadForestData()]).then(
    ([core, forestLayout]) => ({
      ...core,
      forestLayout,
    })
  );
}
