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

function transactionDone(transaction: IDBTransaction, message: string): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error(message));
    transaction.onabort = () => reject(transaction.error ?? new Error(message));
  });
}

const REVISION_KEY = "revision";
// Isi penyimpanan menurut tab ini. undefined berarti penyimpanan belum pernah berhasil dibaca.
let known: { state: GuestState; revision: string | null } | undefined;
let revisionCounter = 0;
const writer = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

function nextRevision(): string {
  revisionCounter += 1;
  return `${writer}:${revisionCounter}`;
}

export async function loadGuestState(): Promise<GuestState> {
  const database = await openGuestDatabase();
  const store = database.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME);
  const revisionRequest = store.get(REVISION_KEY);
  const value = await requestResult(store.get(STATE_KEY));
  const state = normalizeGuestState(value);
  known = { state, revision: typeof revisionRequest.result === "string" ? revisionRequest.result : null };
  return state;
}

/**
 * Menyimpan satu perubahan. Kalau tab lain sudah menulis lebih dulu, perubahan diterapkan
 * pada data terbaru supaya progres dari tab itu tidak tertimpa.
 * Mengembalikan isi penyimpanan sesudah perubahan.
 */
export async function commitGuestState(
  previous: GuestState,
  next: GuestState,
  updater: (state: GuestState) => GuestState,
): Promise<GuestState> {
  const database = await openGuestDatabase();
  const transaction = database.transaction(STORE_NAME, "readwrite");
  const store = transaction.objectStore(STORE_NAME);
  const before = known;
  let written: typeof known;
  let failure: unknown;
  const revisionRequest = store.get(REVISION_KEY);
  const stateRequest = store.get(STATE_KEY);
  stateRequest.onsuccess = () => {
    try {
      const revision = typeof revisionRequest.result === "string" ? revisionRequest.result : null;
      let state: GuestState;
      if (!known) {
        // Data lama ternyata ada tetapi tadi gagal dibaca. Pakai data itu, jangan ditimpa.
        state = stateRequest.result === undefined ? next : normalizeGuestState(stateRequest.result);
      } else if (known.revision === revision) {
        state = known.state === previous ? next : updater(known.state);
      } else {
        state = updater(normalizeGuestState(stateRequest.result));
      }
      written = { state, revision: nextRevision() };
      store.put({ ...state, schemaVersion: GUEST_SCHEMA_VERSION }, STATE_KEY);
      store.put(written.revision, REVISION_KEY);
      known = written;
    } catch (error) {
      failure = error;
      transaction.abort();
    }
  };
  try {
    await transactionDone(transaction, "Progres gagal disimpan");
  } catch (error) {
    // Isi di memori tetap lebih baru; tulisan berikutnya menyimpannya sekaligus.
    if (written && known === written) known = before ? { state: written.state, revision: before.revision } : undefined;
    throw failure ?? error;
  }
  announceGuestChange();
  return (written as NonNullable<typeof known>).state;
}

/** Mengganti seluruh isi penyimpanan, dipakai saat pengguna menghapus datanya. */
export async function replaceGuestState(state: GuestState): Promise<void> {
  const database = await openGuestDatabase();
  const transaction = database.transaction(STORE_NAME, "readwrite");
  const store = transaction.objectStore(STORE_NAME);
  const revision = nextRevision();
  store.clear();
  store.put({ ...state, schemaVersion: GUEST_SCHEMA_VERSION }, STATE_KEY);
  store.put(revision, REVISION_KEY);
  await transactionDone(transaction, "Data gagal dihapus");
  known = { state, revision };
  announceGuestChange();
}

let channel: BroadcastChannel | null = null;
function guestChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === "undefined") return null;
  channel ??= new BroadcastChannel(DB_NAME);
  return channel;
}

function announceGuestChange(): void {
  guestChannel()?.postMessage("berubah");
}

/** Memberi tahu saat tab lain mengubah progres. */
export function onGuestChange(listener: () => void): () => void {
  const target = guestChannel();
  target?.addEventListener("message", listener);
  return () => target?.removeEventListener("message", listener);
}
