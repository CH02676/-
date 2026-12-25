export type StoreName = 'meals' | 'weights' | 'settings' | 'chat'

const DB_NAME = 'diet-advisor'
const DB_VERSION = 1

let dbPromise: Promise<IDBDatabase> | null = null

export function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    let req: IDBOpenDBRequest
    try {
      if (typeof indexedDB === 'undefined') throw new Error('当前环境不支持 IndexedDB')
      req = indexedDB.open(DB_NAME, DB_VERSION)
    } catch (e) {
      return Promise.reject(e instanceof Error ? e : new Error('无法访问本地数据库'))
    }
    dbPromise = new Promise((resolve, reject) => {
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains('meals')) {
          db.createObjectStore('meals', { keyPath: 'id' }).createIndex('date', 'date')
        }
        if (!db.objectStoreNames.contains('weights')) {
          db.createObjectStore('weights', { keyPath: 'id' }).createIndex('date', 'date')
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'key' })
        }
        if (!db.objectStoreNames.contains('chat')) {
          db.createObjectStore('chat', { keyPath: 'id' })
        }
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => {
        dbPromise = null
        reject(req.error ?? new Error('无法打开本地数据库'))
      }
      req.onblocked = () => {
        dbPromise = null
        reject(new Error('本地数据库被占用，请关闭其他页面后重试'))
      }
    })
  }
  return dbPromise
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
}

function request<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })
}

export async function getAll<T>(store: StoreName): Promise<T[]> {
  const db = await openDb()
  return request<T[]>(db.transaction(store).objectStore(store).getAll() as IDBRequest<T[]>)
}

export async function getOne<T>(store: StoreName, key: IDBValidKey): Promise<T | undefined> {
  const db = await openDb()
  return request<T | undefined>(db.transaction(store).objectStore(store).get(key) as IDBRequest<T | undefined>)
}

export async function put<T>(store: StoreName, value: T): Promise<void> {
  const db = await openDb()
  const tx = db.transaction(store, 'readwrite')
  tx.objectStore(store).put(value)
  await done(tx)
}

export async function del(store: StoreName, key: IDBValidKey): Promise<void> {
  const db = await openDb()
  const tx = db.transaction(store, 'readwrite')
  tx.objectStore(store).delete(key)
  await done(tx)
}

export async function clearStore(store: StoreName): Promise<void> {
  const db = await openDb()
  const tx = db.transaction(store, 'readwrite')
  tx.objectStore(store).clear()
  await done(tx)
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const row = await getOne<{ key: string; value: T }>('settings', key)
  return row ? row.value : fallback
}

export async function setSetting<T>(key: string, value: T): Promise<void> {
  await put('settings', { key, value })
}

export async function resetDb(): Promise<void> {
  if (dbPromise) {
    try {
      ;(await dbPromise).close()
    } catch {
      /* ignore */
    }
    dbPromise = null
  }
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.deleteDatabase(DB_NAME)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
    req.onblocked = () => resolve()
  })
}
