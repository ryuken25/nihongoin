import { InfoPage, InfoSection, infoLink } from "@/components/InfoPage";
import { brand, contactEmailAvailable } from "@/config/brand";

export const metadata = { title: "Privasi" };

export default function PrivacyPage() {
  return <InfoPage title="Privasi">
    <p className="mb-7 max-w-[42rem] leading-relaxed">Halaman ini berlaku untuk situs dan app Android {brand.name} yang dibuat oleh Wyna Dev.</p>
    <InfoSection title="Yang disimpan di perangkatmu">
      <p>Jawaban, jadwal ulangan, pengaturan, soal yang disimpan, dan laporan soal juga disimpan di perangkat ini. Halaman dan audio latihan yang sudah dibuka ikut disimpan supaya bisa dipakai tanpa internet. Saat kamu keluar dari akun, progres di perangkat ini dihapus.</p>
    </InfoSection>
    <InfoSection title="Yang disimpan di akunmu">
      <p>Alamat email yang sudah diverifikasi, jawaban, latihan selesai, soal tersimpan, dan stempel disimpan di server supaya bisa dibuka dari perangkat lain. Kalau di perangkatmu sudah ada progres dari sebelum login diwajibkan, isinya digabungkan ke akun saat pertama masuk. Kalau login dengan Google, app hanya memakai alamat email, status verifikasinya, dan ID akun Google. Kode dan tautan masuk dari email tidak disimpan dalam bentuk aslinya.</p>
    </InfoSection>
    <InfoSection title="Simulasi">
      <p>Jawaban, waktu, dan jumlah putar audio disimpan di server saat simulasi berjalan. Karena itu simulasi menyimpan dua tanda pengenal acak di browser. Riwayat simulasi akun bisa dibuka dari perangkat lain.</p>
    </InfoSection>
    <InfoSection title="Laporan soal">
      <p>Laporan yang kamu kirim dipakai untuk memperbaiki soal. Untuk mencegah penyalahgunaan, app membatasi jumlah permintaan memakai kode samaran yang dibuat dari alamat IP atau email, bukan alamat aslinya.</p>
    </InfoSection>
    <InfoSection title="Iklan dan pelacak">
      <p>App ini tidak memasang iklan atau alat pelacak.</p>
    </InfoSection>
    <InfoSection title="Menghapus data">
      <p>Di <a className={infoLink} href="/aku">tab Aku</a> kamu bisa mengunduh datamu, keluar dari semua perangkat, atau menghapus akun. Kalau app-nya sudah tidak terpasang, ikuti <a className={infoLink} href="/hapus-akun">cara hapus akun</a>. Menghapus akun akan menghapus progres, laporan, dan simulasi yang tertaut ke akun itu. Beberapa catatan pembatas permintaan tanpa alamat IP atau email asli bisa tersisa sementara sebelum dibersihkan.</p>
    </InfoSection>
    {contactEmailAvailable ? <p className="border-t-2 border-line pt-5">Pertanyaan privasi dapat dikirim ke <a className={infoLink} href={`mailto:${brand.contactEmail}`}>{brand.contactEmail}</a>.</p> : null}
  </InfoPage>;
}
