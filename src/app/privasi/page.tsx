import { brand } from "@/config/brand";

export const metadata = { title: "Privasi" };

export default function PrivacyPage() {
  return <article className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-10">
    <h1 className="font-display text-3xl font-bold">Privasi</h1>
    <p>{brand.name} menyimpan progres tamu di IndexedDB perangkatmu. Data itu meliputi jawaban, jadwal ulangan, pengaturan, sesi selesai, simpanan soal, dan laporan soal. Kamu bisa menghapusnya lewat tab Aku.</p>
    <p>Saat pertama login, progres tamu boleh digabung ke akun itu. Penanda ID akun terakhir yang tersinkron disimpan lokal agar progres tidak terkirim ke akun lain pada perangkat yang sama. Jika pemiliknya berbeda, progres lokal diganti dengan progres akun yang sedang login, bukan digabung atau diunggah.</p>
    <p>Saat keluar, progres yang belum tersinkron dicoba disinkronkan lebih dulu. Jika gagal, kamu diberi tahu dan diminta mengonfirmasi sebelum data yang belum tersimpan itu dihapus. Setelah keluar atau menghapus akun, progres akun di perangkat dihapus; pengaturan tampilan tetap ada. Hasil sinkron dari sesi akun yang sudah ditinggalkan diabaikan.</p>
    <p>Saat login, alamat email dan progres disimpan di database. Percobaan dan sesi latihan dikirim hanya jika belum diakui server, dalam potongan maksimal 500 butir. Perubahan simpanan, termasuk penghapusannya, disinkronkan dengan waktu perubahan sehingga simpanan tidak muncul kembali dari perangkat lain.</p>
    <p>Kode email disimpan sebagai HMAC, bukan kode aslinya. Sesi login memakai token acak dan hanya hash token yang disimpan. Cookie login bersifat httpOnly, memakai SameSite=Lax, dan Secure di production.</p>
    <p>Login Google memakai authorization code, PKCE, state, dan nonce. App membaca ID Google, alamat email, dan status verifikasi email. ID Google tidak dikirim ke browser pada respons sesi atau login. Akun email dan Google hanya digabung jika Google menyatakan email sudah terverifikasi, dan ID Google yang berbeda tidak menimpa akun yang sudah terhubung.</p>
    <p>Jika database tersedia, laporan soal juga disimpan di server. Batas laju memakai HMAC dengan AUTH_SECRET untuk IP dan email bila rahasia itu tersedia; tanpa rahasia, digunakan hash SHA-256 dengan namespace. Header IP dari proxy hanya dipercaya jika TRUST_PROXY_HEADERS diaktifkan secara eksplisit. App tidak memasang iklan atau alat pelacak.</p>
    <p>Hapus akun menghapus progres, laporan, sesi simulasi yang dibuat saat login, kode email, dan batas laju email jangka pendek. Satu baris batas verifikasi harian berbentuk HMAC email dapat disisakan untuk mencegah penyalahgunaan; baris itu memenuhi syarat dihapus setelah jendelanya berusia 48 jam. Sesi login kedaluwarsa, kode email yang sudah kedaluwarsa lebih dari 24 jam, dan jendela batas laju yang sudah berusia lebih dari 48 jam dibersihkan dengan perintah <code>npm run db:cleanup</code>.</p>
    <p>Tab Aku menyediakan unduhan data JSON, keluar, keluar dari semua perangkat, dan hapus akun. Simulasi memakai cookie tamu acak agar jawaban, waktu, dan jumlah putar audio dapat disimpan di server. File audio simulasi tidak disajikan sebagai file publik.</p>
    <p>Di development, pengirim email percobaan menulis alamat tujuan dan kode ke log server. Tidak ada email sungguhan yang dikirim oleh versi itu. Pengirim development tidak dapat aktif di production.</p>
    <p>Pertanyaan privasi dapat dikirim ke <a className="text-action underline" href={`mailto:${brand.contactEmail}`}>{brand.contactEmail}</a>.</p>
  </article>;
}
