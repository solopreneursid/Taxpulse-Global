import {KEY, empty, parseBackup, validate} from './model.mjs';

const readFailed = 'This browser did not let TaxPulse read its storage. Reload with browser storage enabled before saving. File review tools still work.';
const writeFailed = 'Could not save to this browser. Nothing was replaced. Free space or enable storage, then retry.';
const conflict = 'This workspace changed in another tab. Nothing was replaced. Copy any unsaved edits, close the other tab, then reload.';

export function createWorkspaceStore(getStorage, getLocks) {
  let raw, loaded = false, protectedCopy = false;
  return {
    load() {
      try { raw = getStorage().getItem(KEY); }
      catch { return {state: empty(), issue: readFailed}; }
      loaded = true;
      if (raw === null) return {state: empty(), issue: ''};
      try { return {state: parseBackup(raw), issue: ''}; }
      catch {
        protectedCopy = true;
        return {state: empty(), issue: 'Your unreadable workspace was preserved. Download its raw copy under Workspace data before resetting or restoring.'};
      }
    },
    get protectedCopy() { return protectedCopy; },
    get rawCopy() { return protectedCopy ? raw : null; },
    changedExternally(value) { return loaded && value !== raw; },
    async save(next, {replace = false} = {}) {
      if (!loaded) throw Error(readFailed);
      if (protectedCopy && !replace) throw Error('Your unreadable saved copy is protected. Go to Workspace data to download it and explicitly restore or reset.');
      const locks = getLocks();
      if (!locks?.request) throw Error('To save safely, open TaxPulse in an up-to-date browser over HTTPS.');
      const expected = raw;
      const normalized = validate(next);
      const payload = JSON.stringify(normalized);
      return locks.request(KEY, () => {
        let disk, storage;
        try {
          storage = getStorage();
          disk = storage.getItem(KEY);
        } catch { throw Error(readFailed); }
        if (raw !== expected || disk !== expected) throw Error(conflict);
        try { storage.setItem(KEY, payload); }
        catch { throw Error(writeFailed); }
        raw = payload;
        protectedCopy = false;
        return normalized;
      });
    }
  };
}
