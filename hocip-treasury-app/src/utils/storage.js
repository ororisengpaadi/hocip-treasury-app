import { readTextFile, writeTextFile, exists, mkdir } from '@tauri-apps/plugin-fs';
import { appLocalDataDir, join } from '@tauri-apps/api/path';
import { getDefaultData, normaliseData } from './dataModel';

const FILENAME = 'treasury-2025-2026.json';
const BROWSER_KEY = 'hocip-treasury-data';

// When running with plain `npm run dev` (no Tauri shell) the fs plugin is
// unavailable, so fall back to localStorage instead of silently losing data.
const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

async function getFilePath() {
  const dir = await appLocalDataDir();
  return await join(dir, FILENAME);
}


export async function loadData() {
  try {
    if (!isTauri) {
      const raw = window.localStorage.getItem(BROWSER_KEY);
      if (!raw) return getDefaultData();
      const { data, migrated } = normaliseData(JSON.parse(raw));
      if (migrated) window.localStorage.setItem(`${BROWSER_KEY}-backup-v1`, raw);
      return data;
    }
    const path = await getFilePath();
    const fileExists = await exists(path);
    if (!fileExists) {
      const defaults = getDefaultData();
      await saveData(defaults);
      return defaults;
    }
    const content = await readTextFile(path);
    const { data, migrated } = normaliseData(JSON.parse(content));
    if (migrated) {
      // Keep an untouched copy of the old-format file before upgrading it.
      const backupPath = await join(await appLocalDataDir(), FILENAME.replace('.json', '.backup-v1.json'));
      if (!(await exists(backupPath))) await writeTextFile(backupPath, content);
      await saveData(data);
    }
    return data;
  } catch (e) {
    // Never fall back to empty data here: the next save would overwrite the
    // treasurer's real file. Let the app show the error instead.
    console.error('Load failed:', e);
    throw new Error(`Could not read the treasury data file (${e?.message || e}).`);
  }
}

export async function saveData(data) {
  try {
    const payload = { ...data, lastUpdated: new Date().toISOString() };
    if (!isTauri) {
      window.localStorage.setItem(BROWSER_KEY, JSON.stringify(payload));
      return true;
    }
    const dir = await appLocalDataDir();
    if (!(await exists(dir))) {
      await mkdir(dir, { recursive: true });
    }
    const path = await join(dir, FILENAME);
    await writeTextFile(path, JSON.stringify(payload, null, 2));
    return true;
  } catch (e) {
    console.error('Save failed:', e);
    return false;
  }
}
