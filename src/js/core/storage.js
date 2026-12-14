/* ============================================================
   STORAGE: localStorage for prefs/session, IndexedDB for sound files
   ============================================================ */
export const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { console.warn('save failed', e); } },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} },
};
export const IDB = (() => {
  let dbp = null;
  const open = () => dbp || (dbp = new Promise((res, rej) => {
    try {
      const r = indexedDB.open('answerregatta', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    } catch (e) { rej(e); }
  }));
  const tx = (mode, fn) => open().then(db => new Promise((res, rej) => {
    const st = db.transaction('kv', mode).objectStore('kv'); const r = fn(st);
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }));
  return {
    get: k => tx('readonly', s => s.get(k)).catch(() => null),
    set: (k, v) => tx('readwrite', s => s.put(v, k)).catch(e => console.warn(e)),
    del: k => tx('readwrite', s => s.delete(k)).catch(() => {}),
    clear: () => tx('readwrite', s => s.clear()).catch(() => {}),
  };
})();
/** Merge saved values into defaults: unknown keys are dropped, missing keys get defaults. */
export function deepMerge(base, add) {
  const o = Array.isArray(base) ? base.slice() : {...base};
  if (!add || typeof add !== 'object') return o;
  for (const k in base) {
    if (!(k in add)) continue;
    if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) o[k] = deepMerge(base[k], add[k]);
    else o[k] = add[k];
  }
  return o;
}
