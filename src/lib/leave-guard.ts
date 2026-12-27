type LeaveGuard = (href: string) => void;

let activeGuard: LeaveGuard | null = null;

/** Dipasang layar yang perlu bertanya sebelum ditinggalkan. Hasilnya fungsi untuk melepas penjaga itu. */
export function setLeaveGuard(guard: LeaveGuard): () => void {
  activeGuard = guard;
  return () => {
    if (activeGuard === guard) activeGuard = null;
  };
}

/** true berarti tautan ditahan dan layar aktif sedang bertanya. */
export function holdLeave(href: string): boolean {
  if (!activeGuard) return false;
  activeGuard(href);
  return true;
}
