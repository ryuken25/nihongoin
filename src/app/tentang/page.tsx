import { InfoPage, InfoSection, infoLink } from "@/components/InfoPage";
import { StationNumber } from "@/components/StationSign";
import { brand } from "@/config/brand";
import { EXAM_IDS, EXAM_INFO } from "@/config/exams";

export const metadata = { title: "Tentang" };

const jlptStops = EXAM_IDS.filter((id) => EXAM_INFO[id].family === "jlpt");

export default function AboutPage() {
  return (
    <InfoPage title={`Tentang ${brand.name}`}>
      <p className="max-w-[42rem] text-lg leading-relaxed lg:text-xl lg:leading-relaxed">{brand.name} berisi soal latihan bahasa Jepang untuk JLPT N5 sampai N1 dan <span className="whitespace-nowrap">JFT-Basic</span>.</p>
      <div aria-hidden className="mb-9 mt-6 flex items-center gap-5 sm:gap-8">
        <div className="flex max-w-lg flex-1 items-center">
          {jlptStops.map((id, index) => (
            <span key={id} data-line={id} className={index < jlptStops.length - 1 ? "flex flex-1 items-center" : "flex items-center"}>
              <StationNumber line={EXAM_INFO[id].shortName} className="max-sm:h-10 max-sm:w-10" />
              {index < jlptStops.length - 1 ? <span className="h-2.5 flex-1 bg-action" /> : null}
            </span>
          ))}
        </div>
        <span data-line="jft" className="flex"><StationNumber line={EXAM_INFO.jft.shortName} className="max-sm:h-10 max-sm:w-10 max-sm:border-4" /></span>
      </div>
      <InfoSection title="Soal dan materi">
        <p>Soal, bacaan, dan media dibuat untuk app ini. Bab materi saat ini baru tersedia untuk N5. Bagian yang belum tersedia ditandai masih disiapkan.</p>
      </InfoSection>
      <InfoSection title="Hasil latihan">
        <p>Hasil latihan hanya berupa jumlah benar, persentase, dan bagian yang perlu dilatih. Itu bukan nilai resmi, status lulus, level CEFR, atau prediksi kelulusan.</p>
        <p>App ini tidak terafiliasi dengan Japan Foundation atau JEES.</p>
      </InfoSection>
      <InfoSection title="Progresmu">
        <p>Kamu perlu masuk dulu sebelum belajar, lewat Google atau tautan email. Progresmu disimpan di akun, jadi bisa dilanjutkan di HP atau laptop lain. Setelah pernah masuk, app tetap bisa dibuka tanpa internet.</p>
      </InfoSection>
      <InfoSection title="Suara">
        <p>Suara di soal mendengar dibuat dengan VOICEVOX Nemo. Suara Raka dibuat dengan ElevenLabs.</p>
      </InfoSection>
      <InfoSection title="Data latihan menulis">
        <p>Urutan goresan memakai data <a className={infoLink} href="https://kanjivg.tagaini.net">KanjiVG</a>, hak cipta Ulrich Apel, dengan lisensi <a className={infoLink} href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>.</p>
        <p>Bacaan kanji memakai data KANJIDIC2 milik <a className={infoLink} href="https://www.edrdg.org/edrdg/licence.html">Electronic Dictionary Research and Development Group</a>, dengan lisensi <a className={infoLink} href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.</p>
        <p>Datanya kami pilih dan susun ulang per stasiun. Arti bahasa Indonesia dan contoh katanya kami tambahkan sendiri. Hasilnya juga dibagikan dengan lisensi CC BY-SA 4.0, <a className={infoLink} href="/goresan/LISENSI.txt">keterangannya ada di sini</a>.</p>
      </InfoSection>
    </InfoPage>
  );
}
