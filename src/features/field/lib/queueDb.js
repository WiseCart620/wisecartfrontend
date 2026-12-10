// offline queue (IndexedDB)
const openDb = () => new Promise((res, rej) => {
    const r = indexedDB.open('wisecart-field', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('queue', { keyPath: 'id', autoIncrement: true });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
});
const tx = async (mode, fn) => {
    const db = await openDb();
    return new Promise((res, rej) => {
        const t = db.transaction('queue', mode);
        const req = fn(t.objectStore('queue'));
        t.oncomplete = () => res(req && req.result);
        t.onerror = () => rej(t.error);
    });
};
export const qAdd = (i) => tx('readwrite', s => s.add(i));
export const qAll = () => tx('readonly', s => s.getAll());
export const qPut = (i) => tx('readwrite', s => s.put(i));
export const qDel = (id) => tx('readwrite', s => s.delete(id));
