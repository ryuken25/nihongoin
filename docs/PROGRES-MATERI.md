# Penyimpanan progres materi

Posisi kartu, waktu penyelesaian level, dan stempel disimpan di IndexedDB pada perangkat. State tamu memakai skema versi 2 dan pembacaan versi 1 mempertahankan seluruh data latihan lama.

Sinkron akun saat ini hanya memiliki payload untuk percobaan soal, sesi selesai, dan simpanan soal. Belum ada representasi server untuk posisi kartu atau stempel. Karena itu `LESSON_PROGRESS_SYNC` bernilai `device-only`; tidak ada perubahan pada payload akun atau skema database server.
