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

import { rememberLook } from "@/lib/look";
import {
  commitGuestState,
  loadGuestState,
  onGuestChange,
  replaceGuestState,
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
  // Perubahan yang datang sebelum penyimpanan selesai dibaca ditahan dulu.
  const waiting = useRef<Array<(state: GuestState) => GuestState> | null>([]);
  const outstanding = useRef(0);
  const writes = useRef<Promise<void>>(Promise.resolve());

  const show = useCallback((next: GuestState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  const apply = useCallback((updater: (current: GuestState) => GuestState) => {
    const previous = stateRef.current;
    const next = updater(previous);
    show(next);
    outstanding.current += 1;
    setPendingWrites((count) => count + 1);
    // Transaksi readwrite pada store yang sama dijalankan IndexedDB sesuai
    // urutan pembuatannya. Mulai segera agar tab yang ditutup tidak menunggu antrean.
    const write = commitGuestState(previous, next, updater);
    writes.current = write
      .then((stored) => {
        outstanding.current -= 1;
        // Tab lain ikut menulis, jadi tampilkan hasil gabungannya.
        if (outstanding.current === 0 && stored !== stateRef.current) show(stored);
        setStorageError(null);
      })
      .catch((error: unknown) => {
        outstanding.current -= 1;
        setStorageError(error instanceof Error ? error.message : "Progres gagal disimpan");
      })
      .finally(() => {
        setPendingWrites((count) => Math.max(count - 1, 0));
      });
  }, [show]);

  useEffect(() => {
    let active = true;
    const read = async () => {
      let failure: unknown;
      // Safari kadang gagal membuka IndexedDB pada percobaan pertama.
      for (const delay of [0, 250, 1000]) {
        if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
        if (!active) return;
        try {
          const loaded = await loadGuestState();
          if (!active) return;
          show(loaded);
          setStorageError(null);
          failure = undefined;
          break;
        } catch (error) {
          failure = error;
        }
      }
      if (!active) return;
      if (failure) setStorageError(failure instanceof Error ? failure.message : "Penyimpanan tidak tersedia");
      const queued = waiting.current ?? [];
      waiting.current = null;
      setLoading(false);
      queued.forEach(apply);
    };
    void read();
    const stopListening = onGuestChange(() => {
      if (waiting.current) return;
      void loadGuestState().then((loaded) => {
        if (active && outstanding.current === 0) show(loaded);
      }).catch(() => undefined);
    });
    return () => {
      active = false;
      stopListening();
    };
  }, [apply, show]);

  useEffect(() => {
    // Sebelum datanya terbaca, tampilan dari kunjungan terakhir yang dipakai (lihat LOOK_SCRIPT).
    if (loading) return;
    const { theme, world } = state.settings;
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.dunia = world;
    rememberLook(theme, world);
  }, [loading, state.settings]);

  useEffect(() => {
    document.documentElement.dataset.saving = pendingWrites > 0 ? "true" : "false";
  }, [pendingWrites]);

  const updateGuest = useCallback((updater: (current: GuestState) => GuestState) => {
    if (waiting.current) waiting.current.push(updater);
    else apply(updater);
  }, [apply]);

  const resetGuest = useCallback(async () => {
    await writes.current;
    const next = createDefaultGuestState();
    await replaceGuestState(next);
    show(next);
  }, [show]);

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
