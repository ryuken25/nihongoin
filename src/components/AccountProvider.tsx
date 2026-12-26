"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

import { useGuest } from "@/components/GuestProvider";
import type { AuthCapabilities } from "@/server/auth/config";
import type { UserRecord } from "@/server/auth/accounts";
import { mergeServerProgress, progressPayload, type ProgressSyncInput } from "@/lib/progress";

type SyncStatus = "idle" | "syncing" | "saved" | "offline" | "error";

interface AccountContextValue {
  user: UserRecord | null;
  capabilities: AuthCapabilities;
  loading: boolean;
  syncStatus: SyncStatus;
  refresh: () => Promise<void>;
  sync: () => Promise<void>;
  logout: (allDevices?: boolean) => Promise<void>;
}

const AccountContext = createContext<AccountContextValue | null>(null);

export function AccountProvider({ children }: { children: ReactNode }) {
  const { state, loading: guestLoading, updateGuest } = useGuest();
  const [user, setUser] = useState<UserRecord | null>(null);
  const [capabilities, setCapabilities] = useState<AuthCapabilities>({ email: false, google: false });
  const [loading, setLoading] = useState(true);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("idle");
  const stateRef = useRef(state);
  const syncQueue = useRef<Promise<void>>(Promise.resolve());
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/auth/session", { cache: "no-store" });
      if (!response.ok) throw new Error("Status akun gagal dimuat");
      const body = await response.json() as { user: UserRecord | null; capabilities: AuthCapabilities };
      setUser(body.user);
      setCapabilities(body.capabilities);
    } catch {
      setUser(null);
      setCapabilities({ email: false, google: false });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void refresh(), 0);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  const sync = useCallback(async () => {
    if (!user) return;
    setSyncStatus("syncing");
    syncQueue.current = syncQueue.current.then(async () => {
      try {
        const response = await fetch("/api/progress/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(progressPayload(stateRef.current)),
        });
        if (!response.ok) throw new Error("Sinkronisasi gagal");
        const body = await response.json() as { progress: ProgressSyncInput };
        updateGuest((current) => mergeServerProgress(current, body.progress));
        setSyncStatus("saved");
      } catch (error) {
        setSyncStatus(error instanceof TypeError ? "offline" : "error");
      }
    });
    return syncQueue.current;
  }, [updateGuest, user]);

  const completedCount = state.completedSessions.length;
  useEffect(() => {
    if (!user || guestLoading) return;
    const timer = window.setTimeout(() => void sync(), 0);
    return () => window.clearTimeout(timer);
  }, [completedCount, guestLoading, sync, user]);

  useEffect(() => {
    if (!user) return;
    const online = () => void sync();
    window.addEventListener("online", online);
    return () => window.removeEventListener("online", online);
  }, [sync, user]);

  const logout = useCallback(async (allDevices = false) => {
    const response = await fetch(allDevices ? "/api/auth/logout-all" : "/api/auth/logout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    if (!response.ok) throw new Error("Keluar belum berhasil");
    setUser(null);
    setSyncStatus("idle");
  }, []);

  return <AccountContext.Provider value={{ user, capabilities, loading, syncStatus, refresh, sync, logout }}>
    {children}
  </AccountContext.Provider>;
}

export function useAccount(): AccountContextValue {
  const value = useContext(AccountContext);
  if (!value) throw new Error("useAccount harus dipakai di dalam AccountProvider");
  return value;
}
