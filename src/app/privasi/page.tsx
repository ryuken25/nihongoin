import { HomeButton } from "@/components/HomeButton";
import { brand, contactEmailAvailable } from "@/config/brand";

export const metadata = { title: "Privasi" };

export default function PrivacyPage() {
  return <article className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-10">
    <HomeButton showLabel className="self-start" />
    <h1 className="font-display text-3xl font-bold">Privasi</h1>
    <section>
      <h2 className="font-display text-xl font-bold">Yang disimpan di perangkatmu</h2>
      <p className="mt-2">Kalau kamu belajar tanpa login, semua progres disimpan di perangkat ini: jawaban, jadwal ulangan, pengaturan, soal yang disimpan, dan laporan soal. Halaman dan audio latihan yang sudah dibuka juga disimpan supaya bisa dipakai tanpa internet. Kamu bisa menghapus progres lewat <a className="text-action underline" href="/aku">tab Aku</a>. Kalau data browser dihapus, progres tamu ikut hilang.</p>
    </section>
    <section>
      <h2 className="font-display text-xl font-bold">Kalau kamu login</h2>
      <p className="mt-2">Alamat email yang sudah diverifikasi, jawaban, latihan selesai, soal tersimpan, dan stempel disimpan di server supaya bisa dibuka dari perangkat lain. Saat pertama login, progres tamu berupa jawaban, latihan selesai, soal tersimpan, dan stempel digabungkan ke akun. Kalau login dengan Google, app hanya memakai alamat email, status verifikasinya, dan ID akun Google. Kode dan tautan masuk dari email tidak disimpan dalam bentuk aslinya.</p>
    </section>
    <section>
      <h2 className="font-display text-xl font-bold">Simulasi</h2>
      <p className="mt-2">Jawaban, waktu, dan jumlah putar audio disimpan di server saat simulasi berjalan. Karena itu simulasi menyimpan dua tanda pengenal acak di browser, juga untuk tamu. Ringkasan riwayat simulasi tamu yang ditampilkan hanya ada di perangkat. Riwayat simulasi akun bisa dibuka dari perangkat lain.</p>
    </section>
    <section>
      <h2 className="font-display text-xl font-bold">Laporan soal</h2>
      <p className="mt-2">Laporan yang kamu kirim dipakai untuk memperbaiki soal. Untuk mencegah penyalahgunaan, app membatasi jumlah permintaan memakai kode samaran yang dibuat dari alamat IP atau email, bukan alamat aslinya.</p>
    </section>
    <section>
      <h2 className="font-display text-xl font-bold">Iklan dan pelacak</h2>
      <p className="mt-2">App ini tidak memasang iklan atau alat pelacak.</p>
    </section>
    <section>
      <h2 className="font-display text-xl font-bold">Menghapus data</h2>
      <p className="mt-2">Di <a className="text-action underline" href="/aku">tab Aku</a> kamu bisa mengunduh datamu, keluar dari semua perangkat, atau menghapus akun. Menghapus akun akan menghapus progres, laporan, dan simulasi yang tertaut ke akun itu. Beberapa catatan pembatas permintaan tanpa alamat IP atau email asli bisa tersisa sementara sebelum dibersihkan.</p>
    </section>
    {contactEmailAvailable ? <p>Pertanyaan privasi dapat dikirim ke <a className="text-action underline" href={`mailto:${brand.contactEmail}`}>{brand.contactEmail}</a>.</p> : null}
  </article>;
}
