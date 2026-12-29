const LOOK_KEY = "nihongoin-tampilan";

/** Salinan tema dan waktu yang dipakai. Data aslinya di IndexedDB baru terbaca setelah layar pertama tampil. */
export function rememberLook(theme: string, world: string): void {
  try {
    localStorage.setItem(LOOK_KEY, `${theme} ${world}`);
  } catch {
    // Tanpa penyimpanan, kunjungan berikutnya mulai dari warna bawaan dulu.
  }
}

/** Dijalankan sebelum halaman digambar, supaya warnanya tidak berkedip saat dibuka. */
export const LOOK_SCRIPT = `try{var t=(localStorage.getItem("${LOOK_KEY}")||"").split(" ");if(t[1]){document.documentElement.dataset.theme=t[0];document.documentElement.dataset.dunia=t[1]}}catch(e){}`;
