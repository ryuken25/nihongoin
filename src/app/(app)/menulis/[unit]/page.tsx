import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { WritingMap } from "@/components/WritingMap";
import { WritingSession } from "@/components/WritingSession";
import { WRITING_UNITS, writingUnit } from "@/lib/goresan";
import { isWritingMap, WRITING_MAPS } from "@/lib/writing-progress";

/** Satu alamat untuk dua hal: peta satu jalur, misalnya /menulis/n4, dan sesi satu stasiun, misalnya /menulis/n4-03. */
interface PageProps {
  params: Promise<{ unit: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return [...WRITING_MAPS, ...WRITING_UNITS.map((unit) => unit.id)].map((unit) => ({ unit }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const unit = writingUnit((await params).unit);
  return { title: unit ? `Menulis ${unit.chars}` : "Belajar menulis" };
}

export default async function WritingUnitPage({ params }: PageProps) {
  const { unit: slug } = await params;
  if (isWritingMap(slug)) return <WritingMap map={slug} />;
  const unit = writingUnit(slug);
  if (!unit) notFound();
  return <WritingSession key={unit.id} unit={unit} />;
}
