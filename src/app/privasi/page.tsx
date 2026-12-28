import { InfoPage, InfoSection, infoLink } from "@/components/InfoPage";
import { brand, contactEmailAvailable } from "@/config/brand";

export const metadata = { title: "Privasi" };

export default function PrivacyPage() {
  return <InfoPage title="Privasi">
    <InfoSection title="Yang disimpan di perangkatmu">
      <p>Kalau kamu belajar tanpa login, semua progres disimpan di perangkat ini: jawaban, jadwal ulangan, pengaturan, soal yang disimpan, dan laporan soal. Halaman dan audio latihan yang sudah dibuka juga disimpan supaya bisa dipakai tanpa internet. Kamu bisa menghapus progres lewat <a className={infoLink} href="/aku">tab Aku</a>. Kalau data browser dihapus, progres tamu ikut hilang.</p>
    </InfoSection>
    <InfoSection title="Kalau kamu login">
      <p>Alamat email yang sudah diverifikasi, jawaban, latihan selesai, soal tersimpan, dan stempel disimpan di server supaya bisa dibuka dari perangkat lain. Saat pertama login, progres tamu berupa jawaban, latihan selesai, soal tersimpan, dan stempel digabungkan ke akun. Kalau login dengan Google, app hanya memakai alamat email, status verifikasinya, dan ID akun Google. Kode dan tautan masuk dari email tidak disimpan dalam bentuk aslinya.</p>
    </InfoSection>
    <InfoSection title="Simulasi">
      <p>Jawaban, waktu, dan jumlah putar audio disimpan di server saat simulasi berjalan. Karena itu simulasi menyimpan dua tanda pengenal acak di browser, juga untuk tamu. Ringkasan riwayat simulasi tamu yang ditampilkan hanya ada di perangkat. Riwayat simulasi akun bisa dibuka dari perangkat lain.</p>
    </InfoSection>
    <InfoSection title="Laporan soal">
      <p>Laporan yang kamu kirim dipakai untuk memperbaiki soal. Untuk mencegah penyalahgunaan, app membatasi jumlah permintaan memakai kode samaran yang dibuat dari alamat IP atau email, bukan alamat aslinya.</p>
    </InfoSection>
    <InfoSection title="Iklan dan pelacak">
      <p>App ini tidak memasang iklan atau alat pelacak.</p>
    </InfoSection>
    <InfoSection title="Menghapus data">
      <p>Di <a className={infoLink} href="/aku">tab Aku</a> kamu bisa mengunduh datamu, keluar dari semua perangkat, atau menghapus akun. Menghapus akun akan menghapus progres, laporan, dan simulasi yang tertaut ke akun itu. Beberapa catatan pembatas permintaan tanpa alamat IP atau email asli bisa tersisa sementara sebelum dibersihkan.</p>
    </InfoSection>
    {contactEmailAvailable ? <p className="border-t-2 border-line pt-5">Pertanyaan privasi dapat dikirim ke <a className={infoLink} href={`mailto:${brand.contactEmail}`}>{brand.contactEmail}</a>.</p> : null}
  </InfoPage>;
}
