"use client";

import { useEffect, useRef, type CSSProperties } from "react";

import { EXAM_INFO, type ExamId } from "@/config/exams";
import { formatStampDate, stampTilt } from "@/lib/date-stamp";
import { playSound } from "@/lib/sound";

export interface DateStampProps {
  exam: ExamId;
  dateKey: string;
  seed: string;
  animate: boolean;
}

export function DateStamp({ exam, dateKey, seed, animate }: DateStampProps) {
  const played = useRef(false);
  const examName = EXAM_INFO[exam].shortName;
  const date = formatStampDate(dateKey);
  const tilt = stampTilt(seed);

  useEffect(() => {
    if (!animate || played.current) return;
    played.current = true;
    playSound("stamp");
  }, [animate]);

  return (
    <svg
      role="img"
      aria-label={`Stempel tanggal ${examName} ${date} 済`}
      data-date-stamp
      data-exam={exam}
      viewBox="0 0 120 120"
      className={animate ? "date-stamp date-stamp-drop h-24 w-24 shrink-0 text-wrong sm:h-28 sm:w-28" : "date-stamp h-24 w-24 shrink-0 text-wrong sm:h-28 sm:w-28"}
      style={{ "--stamp-tilt": `${tilt}deg` } as CSSProperties}
      fill="none"
    >
      <circle cx="60" cy="60" r="54" stroke="currentColor" strokeWidth="4" />
      <circle cx="60" cy="60" r="48" stroke="currentColor" strokeWidth="1.5" />
      <path d="M28 49h64M28 77h64" stroke="currentColor" strokeWidth="1.5" />
      <text
        x="60"
        y="42"
        fill="currentColor"
        fontSize={examName.length > 3 ? 13 : 17}
        fontWeight="700"
        textAnchor="middle"
        style={{ fontFamily: "var(--font-display)" }}
      >{examName}</text>
      <text
        x="60"
        y="70"
        fill="currentColor"
        fontSize="17"
        fontWeight="700"
        textAnchor="middle"
        style={{ fontFamily: "var(--font-display)" }}
      >{date}</text>
      <text
        x="60"
        y="101"
        lang="ja"
        fill="currentColor"
        fontSize="21"
        fontWeight="700"
        textAnchor="middle"
        style={{ fontFamily: "var(--font-display)" }}
      >済</text>
    </svg>
  );
}
