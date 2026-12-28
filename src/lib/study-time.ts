interface AnsweredAt {
  answeredAt: string;
  localDate: string;
}

/** Jeda lebih lama dari ini dianggap berhenti belajar. */
const LONGEST_GAP_SECONDS = 5 * 60;
/** Jawaban pertama setelah berhenti tidak punya jeda yang bisa dihitung. */
const FIRST_ANSWER_SECONDS = 20;

/** Lama latihan pada satu hari, dihitung dari jarak waktu antarjawaban. */
export function studyMinutes(attempts: readonly AnsweredAt[], date: string): number {
  const times = attempts
    .filter((attempt) => attempt.localDate === date)
    .map((attempt) => Date.parse(attempt.answeredAt) / 1000)
    .filter(Number.isFinite)
    .sort((left, right) => left - right);
  if (times.length === 0) return 0;
  let seconds = 0;
  times.forEach((time, index) => {
    const gap = index === 0 ? Infinity : time - times[index - 1]!;
    seconds += gap > LONGEST_GAP_SECONDS ? FIRST_ANSWER_SECONDS : gap;
  });
  return Math.max(1, Math.floor(seconds / 60));
}
