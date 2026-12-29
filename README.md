# Nihongoin

Nihongoin adalah aplikasi web latihan bahasa Jepang untuk pengguna berbahasa Indonesia. Aplikasi ini menyediakan latihan N5, cek level awal, pengulangan soal, dan kerangka simulasi JLPT serta JFT-Basic. Hasil latihan bukan nilai resmi atau prediksi kelulusan.

Nihongoin tidak terafiliasi dengan Japan Foundation atau JEES.

## Yang sudah berjalan

- Onboarding pilihan ujian, target waktu, cek level 12 soal, dan latihan pertama.
- Latihan N5 dengan pilihan bagian, jenis soal, dan jumlah soal. Soal yang memakai stimulus yang sama tetap dipilih sebagai satu kelompok.
- Furigana dengan elemen `ruby`, pembahasan jawaban, sesi yang dapat dilanjutkan, serta navigasi keyboard.
- Progres tamu di IndexedDB, aktivitas harian, simpanan soal, dan jadwal ulangan dengan interval 1, 3, 7, 14, dan 30 hari menurut tanggal lokal perangkat.
- Isi app terbuka setelah masuk. Tanpa konfigurasi login, misalnya di laptop pengembang, app tetap terbuka.
- Login dengan Google, tautan email, atau kode email jika database dan konfigurasi terkait tersedia. Sesi login, logout, logout dari semua perangkat, ekspor data JSON, dan hapus akun sudah memiliki implementasi server.
- Sinkronisasi progres akun ke Postgres, termasuk penggabungan progres tamu dan penghapusan simpanan soal antarperangkat.
- Simulasi mini 12 soal untuk N5 atau JFT-Basic jika kontennya tersedia. Sesi, jawaban, batas waktu, dan jumlah putar audio dikelola server. Riwayat tamu disimpan di perangkat, sedangkan riwayat akun dibaca dari database.
- Pemeriksaan format konten, pemeriksaan teks antarmuka, pemindaian kebocoran kunci simulasi, dan pemeriksaan file tracing build.
- Alat pemeriksaan buta yang mengacak pilihan dan memisahkan peta jawaban dari berkas yang dibaca pemeriksa.

Di development, soal berstatus `draft` ikut dibaca. Di production, hanya soal dan stimulus berstatus `ai_checked` atau `reviewed` yang dibaca. Soal `ai_checked` telah diperiksa oleh AI dan belum diperiksa oleh manusia. Status `reviewed` dipakai untuk pemeriksaan manusia. Konten yang tersedia saat ini belum ada yang berstatus `reviewed`.

## Yang belum tersedia

- Rekaman audio asli. Audio yang ada adalah berkas contoh untuk development dan test.
- Bank latihan untuk N4, N3, N2, N1, dan JFT-Basic.
- Simulasi penuh. Yang diimplementasikan adalah simulasi mini 12 soal.
- Deployment. Belum ada konfigurasi atau proses deploy yang dijalankan dari repo ini.

## Soal simulasi dan status repositori

Folder `content/mock` tidak disertakan dalam repo publik karena soal simulasi berisi kunci, pembahasan, dan transkrip. Tanpa folder itu, aplikasi, unit test, build, dan pemeriksaan tetap berjalan. Halaman Ujian menampilkan `Masih disiapkan` untuk ujian yang tidak memiliki satu set simulasi lengkap, dan API menolak pembuatan sesi dengan respons `CONTENT_UNAVAILABLE` berstatus 503.

Test tidak bergantung pada bank privat tersebut. `tests/fixtures/mock` berisi soal contoh yang memang dibuat untuk test. Playwright menyajikan fixture itu melalui `NIHONGOIN_TEST_MOCK_CONTENT_DIR`. Pembaca konten mengabaikan variabel tersebut di production.

Skrip `content:check`, `test:secrets`, dan `test:tracing` mencetak `SKIP` untuk bagian privat yang tidak ada. Bagian lain tetap diperiksa, termasuk fixture, bundle client, media, dan migrasi database.

## Teknologi

- Next.js 16 dengan App Router dan React 19
- TypeScript dengan pemeriksaan tipe strict
- Tailwind CSS 4
- Zod untuk schema konten dan payload
- Postgres melalui `postgres`, dengan migrasi SQL di `db/migrations`
- PGlite untuk test database lokal
- IndexedDB untuk progres tamu
- Vitest untuk unit dan integration test
- Playwright untuk test browser Chromium
- `lucide-react` untuk ikon antarmuka

## Struktur folder

```text
src/
  app/                 Halaman dan route API
  components/          Komponen React untuk latihan, akun, dan simulasi
  config/              Definisi ujian, jenis soal, dan pemeran
  content/             Schema, pembaca konten, checker, dan pemeriksaan buta
  lib/                 Progres, jadwal ulangan, furigana, dan tipe bersama
  server/              Database, autentikasi, keamanan, dan sesi simulasi
content/
  practice/            Soal latihan yang dapat disertakan di repo
  fixtures/            Fixture untuk pemeriksa schema konten
  mock/                Konten simulasi privat, tidak disertakan di repo publik
tests/
  fixtures/mock/       Soal simulasi buatan test
  e2e/                 Test browser dan fixture pendukungnya
scripts/               Pemeriksaan konten, build, keamanan, dan utilitas database
db/migrations/         Migrasi Postgres
private/media/         Audio simulasi yang tidak disajikan sebagai aset publik
public/media/dev/      Media contoh untuk development
.blind/                Hasil pemeriksaan buta lokal, tidak dilacak git
```

## Menjalankan aplikasi

Gunakan Node.js yang memenuhi persyaratan Next.js 16, lalu pasang dependensi:

```sh
npm ci
npm run dev
```

Buka `http://localhost:3000`. Aplikasi dapat dijalankan tanpa environment variable. Salin `.env.example` ke `.env.local` jika perlu mengatur database atau autentikasi.

### Membuka dari HP di WiFi yang sama

Pastikan HP dan komputer terhubung ke WiFi yang sama, lalu jalankan `npm run dev`. Di terminal lain pada komputer, jalankan `ipconfig` dan cari `IPv4 Address` pada adapter Wi-Fi yang aktif. Buka `http://ALAMAT_IPV4:3000` di HP, dengan `ALAMAT_IPV4` diganti alamat yang ditemukan tadi. Jika Windows meminta izin firewall, izinkan Node.js pada jaringan privat.

Konfigurasi `allowedDevOrigins` untuk jaringan privat hanya berlaku pada server development. Mulai ulang server setelah mengubah konfigurasi tersebut.

Tanpa database, progres tamu tetap berfungsi dan simulasi development memakai penyimpanan memori. Login serta riwayat simulasi akun memerlukan database. Production juga memerlukan database untuk membuka simulasi.

Untuk memakai Postgres:

```sh
npm run db:migrate
```

`DATABASE_URL`, `AUTH_SECRET`, pengiriman email, dan konfigurasi Google dijelaskan di `.env.example`. `EMAIL_MODE=development` hanya untuk test lokal dan tidak dapat dipakai di production.

Menjalankan hasil build production:

```sh
npm run build
npm start
```

## Menjalankan test dan pemeriksaan

```sh
npm run lint
npm run typecheck
npm test
npm run content:check
npm run copy:check
npm run build
npm run test:secrets
npm run test:tracing
npm run test:e2e
```

`test:secrets` dan `test:tracing` memeriksa hasil build, sehingga `build` perlu dijalankan lebih dulu.

Playwright memakai satu worker dan browser headless. Untuk memasang browser di dalam `node_modules` pada PowerShell:

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = "0"
npx playwright install chromium
```

Perintah `test:e2e` menjalankan dua rangkaian bergantian. Rangkaian utama memakai fixture N5 dan JFT. Rangkaian kedua hanya menyediakan N5 untuk memeriksa keadaan ketika ujian lain tidak punya soal. Kedua server test dimatikan oleh Playwright setelah rangkaiannya selesai.

## Pemeriksaan buta dan review

Membuat set pemeriksaan:

```sh
npm run content:blind -- --name kelompok-a
```

Secara default, soal tanpa kunci ditulis ke `.blind/set/kelompok-a`, sedangkan peta dan hasil perbandingan ditulis ke `.blind/peta`. Lokasi dapat diganti secara terpisah melalui `CONTENT_BLIND_DIR` dan `CONTENT_BLIND_MAP_DIR`.

Setelah pemeriksa mengisi `jawaban.json`:

```sh
npm run content:compare -- --name kelompok-a
npm run content:compare -- --name kelompok-a --apply --writer nama-penulis --checker nama-pemeriksa
```

`--apply` hanya memproses butir yang lolos dan menolak perubahan isi sejak set dibuat. Berkas soal menyimpan status serta `review.checkedAt`, `checkedVersion`, dan `method`. Identitas penulis, pemeriksa, versi, tanggal, dan jenis butir ditambahkan ke `private/review-log.json`. File log itu tidak dilacak git. Catatan pengecualian dari `--accept` juga masuk ke log, bukan ditambahkan ke soal.

## Keputusan teknis

### Kunci simulasi tetap di server

Konten simulasi dibaca oleh modul `server-only`. Respons sebelum pengumpulan dibentuk dengan allowlist berisi soal dan pilihan yang sedang dapat dilihat, bukan dengan menyebarkan objek soal lalu menghapus beberapa field. `answerIndex`, `correctOrder`, pembahasan, terjemahan, alasan pilihan salah, bukti kunci, dan transkrip tidak dikirim sebelum pengumpulan. Bagian yang belum aktif dan soal listening linear yang belum dibuka juga tidak dikirim. Pembahasan baru dibentuk setelah sesi berstatus `submitted`.

### Timer mengikuti server

Sesi menyimpan `startedAt` dan `deadlineAt` dari jam server. Browser menyelaraskan tampilan dengan `serverNow`, tetapi tidak menentukan batas akhir. Refresh atau menutup tab tidak mengatur ulang waktu. Aksi yang terlambat ditolak, blok berikutnya dimulai dari deadline sebelumnya, dan sesi terakhir dikumpulkan otomatis. Perubahan jam untuk test hanya tersedia di luar production.

### Batas putar audio atomik

Pencatatan putar dilakukan dalam transaksi sesi. Penyimpanan memori mengantre transaksi, sedangkan Postgres memakai `SELECT ... FOR UPDATE`. Pemeriksaan batas dan penambahan jumlah putar berada dalam satu transaksi sehingga dua permintaan serentak tidak dapat sama-sama memakai sisa putaran yang sama. Route audio juga memeriksa sesi, pemilik, soal aktif, dan izin putar sebelum membaca file dari `private/media`.

### Penggabungan progres tamu dapat diulang

Percobaan dan sesi latihan memiliki ID tetap. Insert database memakai aturan konflik tanpa duplikasi, lalu server mengakui ID yang sudah diproses. Pengiriman diulang tidak menggandakan progres. Payload dibatasi 500 butir per permintaan.

Perubahan simpanan soal memakai waktu perubahan dan `changeId`, termasuk tombstone untuk penghapusan, agar perangkat lama tidak menghidupkan kembali data yang sudah dihapus. `accountOwnerId` di perangkat mencegah progres satu akun terunggah ke akun lain pada browser yang sama.

### Pemeriksaan buta untuk soal

Pilihan diacak dengan sumber acak kriptografis dan ID soal diganti nomor buatan. Berkas untuk pemeriksa tidak memuat ID sumber, kunci, pembahasan, atau metadata review. Peta pengacakan disimpan di folder terpisah. Saat perbandingan, hash isi memastikan soal atau stimulus tidak berubah sejak set dibuat. Identitas review disimpan di log privat, bukan di konten yang akan dipublikasikan.

## Aplikasi Android

Folder `android/` berisi pembungkus Trusted Web Activity. Situsnya dibuka lewat Chrome di HP, jadi login Google, tautan email, dan pembaruan situs langsung ikut. APK baru hanya perlu dibuat kalau ikon, nama, atau alamat situs berubah. Kunci tanda tangan tidak ada di repo, dan sidik jarinya harus sama dengan `public/.well-known/assetlinks.json`.

```sh
cd android
KUNCI=/path/kunci.jks SANDI=/path/kunci.jks.pass gradle assembleRelease
```
