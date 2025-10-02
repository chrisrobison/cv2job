let dbPromise = null;

export function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open('cv2job', 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('profiles')) {
        db.createObjectStore('profiles', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('jobs')) {
        db.createObjectStore('jobs', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('submissions')) {
        const store = db.createObjectStore('submissions', { keyPath: 'id' });
        store.createIndex('by_jobId', 'jobId');
      }
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function tx(storeName, mode) {
  const db = await openDB();
  const tx = db.transaction(storeName, mode);
  return { store: tx.objectStore(storeName), done: new Promise((res, rej)=>{ tx.oncomplete=()=>res(); tx.onerror=()=>rej(tx.error); tx.onabort=()=>rej(tx.error); }) };
}

export async function saveProfile(profile) {
  const { store, done } = await tx('profiles', 'readwrite');
  store.put(profile);
  await done;
  return profile;
}
export async function getProfile(id) {
  const { store, done } = await tx('profiles', 'readonly');
  const req = store.get(id);
  const result = await new Promise((res, rej)=>{ req.onsuccess=()=>res(req.result); req.onerror=()=>rej(req.error); });
  await done; return result;
}

export async function saveJob(job) {
  const { store, done } = await tx('jobs', 'readwrite');
  store.put(job);
  await done; return job;
}
export async function listJobs() {
  const { store, done } = await tx('jobs', 'readonly');
  const req = store.getAll();
  const result = await new Promise((res, rej)=>{ req.onsuccess=()=>res(req.result||[]); req.onerror=()=>rej(req.error); });
  await done; return result;
}
export async function getJob(id) {
  const { store, done } = await tx('jobs', 'readonly');
  const req = store.get(id);
  const result = await new Promise((res, rej)=>{ req.onsuccess=()=>res(req.result); req.onerror=()=>rej(req.error); });
  await done; return result;
}

export async function saveSubmission(sub) {
  const { store, done } = await tx('submissions', 'readwrite');
  store.put(sub);
  await done; return sub;
}
export async function listSubmissions(jobId) {
  const { store, done } = await tx('submissions', 'readonly');
  const idx = store.index('by_jobId');
  const req = idx.getAll(jobId);
  const result = await new Promise((res, rej)=>{ req.onsuccess=()=>res((req.result||[]).sort((a,b)=> (b.createdAt||0)-(a.createdAt||0))); req.onerror=()=>rej(req.error); });
  await done; return result;
}

export async function saveSettings(settings) {
  const { store, done } = await tx('settings', 'readwrite');
  const rec = Object.assign({ id: 'singleton' }, settings);
  store.put(rec);
  await done; return true;
}
export async function loadSettings() {
  const { store, done } = await tx('settings', 'readonly');
  const req = store.get('singleton');
  const result = await new Promise((res, rej)=>{ req.onsuccess=()=>res(req.result); req.onerror=()=>rej(req.error); });
  await done; return result;
}

