const files = {
  sambutan: "welcome",
  hasil: "finish",
  kosong: "rest",
  offline: "offline",
  pembahasan: "review",
  belajar: "study",
  benar: "correct",
  belumTepat: "retry",
} as const;

export type LuluScene = keyof typeof files;

export function Lulu({
  scene,
  className = "h-40 w-40",
  lazy = false,
}: {
  scene: LuluScene;
  className?: string;
  /** Gambar di halaman yang jarang dibuka tidak ikut diunduh lebih dulu. */
  lazy?: boolean;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/lulu/${files[scene]}.webp`}
      alt=""
      width={180}
      height={180}
      decoding="async"
      loading={lazy ? "lazy" : undefined}
      className={`${className} object-contain`}
    />
  );
}
