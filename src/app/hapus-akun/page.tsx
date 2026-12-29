import { InfoPage, InfoSection, infoLink } from "@/components/InfoPage";
import { brand } from "@/config/brand";

export const metadata = { title: "Hapus akun" };

const mail = `mailto:${brand.contactEmail}?subject=${encodeURIComponent(`Hapus akun ${brand.name}`)}`;

export default function DeleteAccountPage() {
  return <InfoPage title={`Hapus akun ${brand.name}`}>
    <InfoSection title="Hapus sendiri">
      <ol className="list-decimal space-y-2 pl-5">
        <li>Buka <a className={infoLink} href="/aku">tab Aku</a> di app atau di situs ini, lalu masuk kalau diminta.</li>
        <li>Di bagian Akun dan penyimpanan, tekan Hapus akun.</li>
        <li>Ketik HAPUS AKUN, lalu tekan Ya, hapus akun. Akunmu langsung terhapus.</li>
      </ol>
    </InfoSection>
    <InfoSection title="Minta lewat email">
      <p>Kirim email ke <a className={infoLink} href={mail}>{brand.contactEmail}</a> dari alamat yang kamu pakai untuk masuk. Akunmu kami hapus paling lama 30 hari setelah email diterima.</p>
    </InfoSection>
    <InfoSection title="Yang ikut terhapus">
      <p>Alamat email, ID akun Google, jawaban, soal tersimpan, stempel, laporan soal, dan riwayat simulasi. Data yang sudah dihapus tidak bisa dikembalikan.</p>
      <p>Catatan pembatas permintaan bisa tersisa sementara. Isinya tidak memuat alamat IP atau email asli.</p>
    </InfoSection>
  </InfoPage>;
}
