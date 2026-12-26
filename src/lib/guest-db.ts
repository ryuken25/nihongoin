import {
  GUEST_SCHEMA_VERSION,
  normalizeGuestState,
  type GuestState,
} from "@/lib/guest";

const DB_NAME = "nihongoin-guest";
const DB_VERSION = GUEST_SCHEMA_VERSION;
const STORE_NAME = "guest";
const STATE_KEY = "state";
let databasePromise: Promise<IDBDatabase> | null = null;

function openGuestDatabase(): Promise<IDBDatabase> {
  if (databasePromise) {
    return databasePromise;
  }
  databasePromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event) => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME);
      }
      if (event.oldVersion < 2 && request.transaction) {
        const legacy = request.transaction.objectStore(STORE_NAME).get(STATE_KEY);
        legacy.onsuccess = () => {
          if (legacy.result !== undefined) {
            request.transaction?.objectStore(STORE_NAME).put(
              normalizeGuestState(legacy.result),
              STATE_KEY,
            );
          }
        };
      }
    };
    request.onsuccess = () => {
      request.result.onversionchange = () => {
        request.result.close();
        databasePromise = null;
      };
      resolve(request.result);
    };
    request.onerror = () => {
      databasePromise = null;
      reject(request.error ?? new Error("IndexedDB gagal dibuka"));
    };
    request.onblocked = () => {
      databasePromise = null;
      reject(new Error("IndexedDB sedang dipakai tab lain"));
    };
  });
  return databasePromise;
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB gagal"));
  });
}

export async function loadGuestState(): Promise<GuestState> {
  const database = await openGuestDatabase();
  const transaction = database.transaction(STORE_NAME, "readonly");
  const value = await requestResult(
    transaction.objectStore(STORE_NAME).get(STATE_KEY),
  );
  return normalizeGuestState(value);
}

export async function saveGuestState(state: GuestState): Promise<void> {
  const database = await openGuestDatabase();
  const transaction = database.transaction(STORE_NAME, "readwrite");
  transaction.objectStore(STORE_NAME).put(
    { ...state, schemaVersion: GUEST_SCHEMA_VERSION },
    STATE_KEY,
  );
  await new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("Progres gagal disimpan"));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("Penyimpanan dibatalkan"));
  });
}

export async function clearGuestState(): Promise<void> {
  const database = await openGuestDatabase();
  const transaction = database.transaction(STORE_NAME, "readwrite");
  transaction.objectStore(STORE_NAME).clear();
  await new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("Data gagal dihapus"));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("Penghapusan dibatalkan"));
  });
}
