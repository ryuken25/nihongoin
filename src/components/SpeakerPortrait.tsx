import { PEMERAN, type PemeranId } from "@/config/pemeran";

export function SpeakerPortrait({ id }: { id: PemeranId }) {
  const person = PEMERAN[id];

  return (
    <span className="inline-flex h-11 w-11 shrink-0 overflow-hidden rounded-full border border-line bg-paper">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={person.portrait}
        alt={`Potret ${person.name}`}
        width={44}
        height={44}
        decoding="async"
        className="h-full w-full object-cover"
      />
    </span>
  );
}
