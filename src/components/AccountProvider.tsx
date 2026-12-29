"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

import { useGuest } from "@/components/GuestProvider";
import type { GuestState } from "@/lib/guest";
import type { AuthCapabilities } from "@/server/auth/config";
import type { PublicUserRecord } from "@/server/auth/accounts";
import type { MockHistoryEntry } from "@/lib/guest";
import { localOnlyMockHistory } from "@/lib/mock/history";
import {
  acknowledgeServerProgress,
  clearAccountProgress,
  hasPendingProgress,
  progressPayload,
  replaceAccountProgress,
  type ProgressSyncInput,
  type SyncServerResult,
} from "@/lib/progress";

type SyncStatus = "idle" | "syncing" | "saved" | "offline" | "error";

interface AccountContextValue {
  user: PublicUserRecord | null;
  capabilities: AuthCapabilities;
  loading: boolean;
  /** Status akun gagal dimuat, biasanya karena internet putus. */
  unreachable: boolean;
  syncStatus: SyncStatus;
  /** Baru saja keluar atau menghapus akun di tab ini, supaya layar masuk bisa bilang. */
  farewell: "logout" | "deleted" | null;
  refresh: () => Promise<void>;
  sync: (options?: { snapshot?: boolean }) => Promise<void>;
  logout: (allDevices?: boolean) => Promise<void>;
  accountDeleted: () => void;
}

const AccountContext = createContext<AccountContextValue | null>(null);
const emptyPayload: ProgressSyncInput = { attempts: [], completedSessions: [], savedQuestions: [], savedQuestionChanges: [] };

class Unauthorized extends Error {}
class StaleSync extends Error {}
/** Tab lain sudah berganti akun, jadi progres tab ini tidak boleh dikirim. */
class AccountChanged extends Error {}

const ACCOUNT_CHANNEL = "nihongoin-akun";

async function postProgress(accountId: string, input: ProgressSyncInput, includeSnapshot: boolean): Promise<SyncServerResult> {
  const response = await fetch("/api/progress/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...input, includeSnapshot, expectedUserId: accountId }),
  });
  if (response.status === 401) throw new Unauthorized();
  if (response.status === 409) throw new AccountChanged();
  if (!response.ok) throw new Error("Progres belum tersimpan di akun");
  return response.json() as Promise<SyncServerResult>;
}

export function AccountProvider({ children }: { children: ReactNode }) {
  const { state, loading: guestLoading, updateGuest } = useGuest();
  const [user, setUser] = useState<PublicUserRecord | null>(null);
  const [capabilities, setCapabilities] = useState<AuthCapabilities>({ email: false, google: false });
  const [loading, setLoading] = useState(true);
  const [unreachable, setUnreachable] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("idle");
  const [farewell, setFarewell] = useState<AccountContextValue["farewell"]>(null);
  const stateRef = useRef(state);
  const userRef = useRef<PublicUserRecord | null>(null);
  const epochRef = useRef(0);
  const initialAccountRef = useRef<string | null>(null);
  const syncQueue = useRef<Promise<void>>(Promise.resolve());
  const channelRef = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const applyGuest = useCallback((updater: (current: GuestState) => GuestState) => {
    updateGuest((current) => {
      const next = updater(current);
      stateRef.current = next;
      return next;
    });
  }, [updateGuest]);

  const adoptUser = useCallback((next: PublicUserRecord | null) => {
    if (userRef.current?.id !== next?.id) {
      epochRef.current += 1;
      initialAccountRef.current = null;
      if (next) channelRef.current?.postMessage(next.id);
    }
    userRef.current = next;
    setUser(next);
    if (next) setFarewell(null);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/auth/session", { cache: "no-store" });
      if (!response.ok) throw new Error("Status akun gagal dimuat");
      const body = await response.json() as { user: PublicUserRecord | null; capabilities: AuthCapabilities };
      adoptUser(body.user);
      setCapabilities(body.capabilities);
      setUnreachable(false);
    } catch {
      adoptUser(null);
      setCapabilities({ email: false, google: false });
      setUnreachable(true);
    } finally {
      setLoading(false);
    }
  }, [adoptUser]);

  useEffect(() => {
    const timer = window.setTimeout(() => void refresh(), 0);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel(ACCOUNT_CHANNEL);
    channelRef.current = channel;
    channel.onmessage = (event: MessageEvent<unknown>) => {
      if (event.data !== (userRef.current?.id ?? null)) void refresh();
    };
    return () => {
      channelRef.current = null;
      channel.close();
    };
  }, [refresh]);

  /** Riwayat lengkap hanya diambil saat akun baru dibuka atau internet kembali, bukan di setiap jawaban. */
  const sync = useCallback(async ({ snapshot = true }: { snapshot?: boolean } = {}) => {
    const account = userRef.current;
    if (!account || guestLoading) return;
    const epoch = epochRef.current;
    const assertActive = () => {
      if (epochRef.current !== epoch || userRef.current?.id !== account.id) throw new StaleSync();
    };
    setSyncStatus("syncing");
    const run = async () => {
      try {
        const previousOwner = stateRef.current.accountOwnerId;
        if (previousOwner && previousOwner !== account.id) {
          if (hasPendingProgress(stateRef.current)
            && !window.confirm("Di perangkat ini masih ada progres dari akun lain yang belum tersimpan. Kalau lanjut dengan akun ini, progres itu dihapus dari perangkat. Lanjut?")) {
            await fetch("/api/auth/logout", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
            adoptUser(null);
            setSyncStatus("idle");
            return;
          }
          // Jangan pernah mengirim isi state milik akun lain. Ambil snapshot bersih lebih dulu.
          const result = await postProgress(account.id, emptyPayload, true);
          assertActive();
          if (!result.progress) throw new Error("Snapshot akun tidak tersedia");
          applyGuest((current) => replaceAccountProgress(current, account.id, result.progress!));
        } else {
          for (let round = 0; hasPendingProgress(stateRef.current); round += 1) {
            if (round >= 1000) throw new Error("Terlalu banyak potongan sinkronisasi");
            const result = await postProgress(account.id, progressPayload(stateRef.current), false);
            assertActive();
            applyGuest((current) => acknowledgeServerProgress(
              { ...current, accountOwnerId: account.id },
              result,
            ));
          }
          if (snapshot) {
            const result = await postProgress(account.id, emptyPayload, true);
            assertActive();
            if (!result.progress) throw new Error("Snapshot akun tidak tersedia");
            applyGuest((current) => acknowledgeServerProgress(
              { ...current, accountOwnerId: account.id },
              result,
            ));
          }
        }
        assertActive();
        setSyncStatus("saved");
      } catch (error) {
        if (error instanceof StaleSync) return;
        if (error instanceof AccountChanged) {
          if (epochRef.current === epoch) {
            setSyncStatus("idle");
            void refresh();
          }
          return;
        }
        if (error instanceof Unauthorized) {
          if (epochRef.current === epoch) {
            adoptUser(null);
            setSyncStatus("idle");
          }
          return;
        }
        if (epochRef.current === epoch && userRef.current?.id === account.id) {
          setSyncStatus(error instanceof TypeError ? "offline" : "error");
        }
      }
    };
    syncQueue.current = syncQueue.current.then(run, run);
    return syncQueue.current;
  }, [adoptUser, applyGuest, guestLoading, refresh]);

  const pending = hasPendingProgress(state);
  const savedRevision = Object.values(state.savedQuestionChanges).map((change) => change.changeId).join("|");
  const stampCount = Object.keys(state.stamps).length;
  const userId = user?.id ?? null;
  useEffect(() => {
    if (!userId || guestLoading) return;
    const initial = initialAccountRef.current !== userId;
    if (!initial && !pending) return;
    initialAccountRef.current = userId;
    void sync({ snapshot: initial });
  }, [guestLoading, pending, savedRevision, state.completedSessions.length, state.practiceAttempts.length, stampCount, sync, userId]);

  useEffect(() => {
    const online = () => {
      if (userRef.current) void sync();
      else void refresh();
    };
    window.addEventListener("online", online);
    return () => window.removeEventListener("online", online);
  }, [refresh, sync]);

  const clearLocalAccount = useCallback((reason: "logout" | "deleted") => {
    epochRef.current += 1;
    initialAccountRef.current = null;
    userRef.current = null;
    setUser(null);
    setFarewell(reason);
    setSyncStatus("idle");
    applyGuest(clearAccountProgress);
    channelRef.current?.postMessage(null);
  }, [applyGuest]);

  const logout = useCallback(async (allDevices = false) => {
    const account = userRef.current;
    if (!account) return;
    await sync();
    if (!userRef.current) return;
    if (hasPendingProgress(stateRef.current)) {
      const approved = window.confirm("Sebagian progres belum tersimpan di akun. Jika tetap keluar, progres itu akan dihapus dari perangkat ini. Lanjutkan?");
      if (!approved) throw new Error("Keluar dibatalkan. Progres yang belum tersimpan di akun masih ada di perangkat ini.");
    }
    if (stateRef.current.mockHistory.length > 0) {
      let localOnly = stateRef.current.mockHistory;
      try {
        const historyResponse = await fetch("/api/mock/history", { cache: "no-store" });
        if (historyResponse.ok) {
          const body = await historyResponse.json() as { history: MockHistoryEntry[] };
          localOnly = localOnlyMockHistory(stateRef.current.mockHistory, body.history);
        }
      } catch {
        // Jika server tidak bisa membuktikan riwayat sudah aman, minta konfirmasi.
      }
      if (localOnly.length > 0) {
        const approved = window.confirm(
          "Riwayat simulasi tamu atau riwayat lain yang hanya ada di perangkat ini akan dihapus saat keluar dan tidak bisa dipulihkan. Lanjutkan?",
        );
        if (!approved) throw new Error("Keluar dibatalkan. Riwayat simulasi di perangkat ini tetap tersimpan.");
      }
    }
    const response = await fetch(allDevices ? "/api/auth/logout-all" : "/api/auth/logout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    if (!response.ok) throw new Error("Keluar belum berhasil");
    clearLocalAccount("logout");
  }, [clearLocalAccount, sync]);

  const accountDeleted = useCallback(() => clearLocalAccount("deleted"), [clearLocalAccount]);

  return <AccountContext.Provider value={{ user, capabilities, loading, unreachable, syncStatus, farewell, refresh, sync, logout, accountDeleted }}>
    {children}
  </AccountContext.Provider>;
}

export function useAccount(): AccountContextValue {
  const value = useContext(AccountContext);
  if (!value) throw new Error("useAccount harus dipakai di dalam AccountProvider");
  return value;
}
