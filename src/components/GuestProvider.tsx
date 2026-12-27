"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  clearGuestState,
  loadGuestState,
  saveGuestState,
} from "@/lib/guest-db";
import { createDefaultGuestState, type GuestState } from "@/lib/guest";

interface GuestContextValue {
  state: GuestState;
  loading: boolean;
  saving: boolean;
  storageError: string | null;
  updateGuest: (updater: (state: GuestState) => GuestState) => void;
  resetGuest: () => Promise<void>;
}

const GuestContext = createContext<GuestContextValue | null>(null);

export function GuestProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<GuestState>(createDefaultGuestState);
  const [loading, setLoading] = useState(true);
  const [pendingWrites, setPendingWrites] = useState(0);
  const [storageError, setStorageError] = useState<string | null>(null);
  const stateRef = useRef(state);
  const writeQueue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let active = true;
    void loadGuestState()
      .then((loaded) => {
        if (active) {
          stateRef.current = loaded;
          setState(loaded);
          setStorageError(null);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setStorageError(
            error instanceof Error ? error.message : "Penyimpanan tidak tersedia",
          );
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = state.settings.theme;
  }, [state.settings.theme]);

  useEffect(() => {
    document.documentElement.dataset.line = state.onboarding.exam;
  }, [state.onboarding.exam]);

  useEffect(() => {
    document.documentElement.dataset.saving = pendingWrites > 0 ? "true" : "false";
  }, [pendingWrites]);

  const updateGuest = useCallback(
    (updater: (current: GuestState) => GuestState) => {
      const next = updater(stateRef.current);
      stateRef.current = next;
      setState(next);
      setPendingWrites((count) => count + 1);
      // Transaksi readwrite pada store yang sama dijalankan IndexedDB sesuai
      // urutan pembuatannya. Mulai segera agar tab yang ditutup tidak menunggu antrean.
      writeQueue.current = saveGuestState(next)
        .then(() => setStorageError(null))
        .catch((error: unknown) => {
          setStorageError(
            error instanceof Error ? error.message : "Progres gagal disimpan",
          );
        })
        .finally(() => {
          setPendingWrites((count) => Math.max(count - 1, 0));
        });
    },
    [],
  );

  const resetGuest = useCallback(async () => {
    await writeQueue.current.catch(() => undefined);
    await clearGuestState();
    const next = createDefaultGuestState();
    stateRef.current = next;
    setState(next);
    await saveGuestState(next);
  }, []);

  return (
    <GuestContext.Provider
      value={{ state, loading, saving: pendingWrites > 0, storageError, updateGuest, resetGuest }}
    >
      {children}
    </GuestContext.Provider>
  );
}

export function useGuest(): GuestContextValue {
  const value = useContext(GuestContext);
  if (!value) {
    throw new Error("useGuest harus dipakai di dalam GuestProvider");
  }
  return value;
}
