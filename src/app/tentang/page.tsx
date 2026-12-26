import { brand } from "@/config/brand";

export const metadata = { title: "Tentang" };

export default function AboutPage() {
  return <article className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-10"><h1 className="font-display text-3xl font-bold">Tentang {brand.name}</h1><p>{brand.name} berisi soal latihan bahasa Jepang untuk JLPT N5 sampai N1 dan JFT-Basic. Soal, bacaan, dan media dibuat untuk app ini. Hasil latihan hanya berupa jumlah benar, persentase, dan bagian yang perlu dilatih.</p><p>App ini tidak terafiliasi dengan Japan Foundation atau JEES. Hasilnya bukan nilai resmi, status lulus, level CEFR, atau prediksi kelulusan.</p><p>Kamu bisa belajar sebagai tamu tanpa login. Progres tamu disimpan di perangkat. Login dengan kode email atau Google baru tampil jika konfigurasinya tersedia.</p><p>Sebagian bank soal masih berstatus draft dan hanya tampil di development. Simulasi penuh dan level yang belum punya soal ditandai masih disiapkan.</p><p>Suara di soal mendengar dibuat dengan VOICEVOX Nemo. Suara Raka dibuat dengan ElevenLabs.</p></article>;
}
