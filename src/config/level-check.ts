import type { ExamId } from "@/config/exams";

export interface LevelCheckQuestion {
  id: string;
  exam: "n5" | "n4" | "n3";
  prompt: string;
  choices: string[];
  answerIndex: number;
}

export const LEVEL_CHECK_QUESTIONS: LevelCheckQuestion[] = [
  { id: "cek-01", exam: "n5", prompt: "毎朝、七時に起きます。「毎朝」の読み方はどれですか。", choices: ["まいあさ", "まいにち", "ごぜん", "あさって"], answerIndex: 0 },
  { id: "cek-02", exam: "n5", prompt: "私は学生＿＿＿。", choices: ["を", "が", "ではありません", "に"], answerIndex: 2 },
  { id: "cek-03", exam: "n5", prompt: "きのう、友達＿＿＿映画を見ました。", choices: ["と", "の", "へ", "や"], answerIndex: 0 },
  { id: "cek-04", exam: "n5", prompt: "「あつい」の反対の言葉はどれですか。", choices: ["あたたかい", "さむい", "すずしい", "あかるい"], answerIndex: 1 },
  { id: "cek-05", exam: "n4", prompt: "雨が降り＿＿＿ですから、かさを持って行きます。", choices: ["そう", "らしい", "よう", "みたい"], answerIndex: 0 },
  { id: "cek-06", exam: "n4", prompt: "この本は三日＿＿＿借りられます。", choices: ["まで", "しか", "だけで", "ごろ"], answerIndex: 0 },
  { id: "cek-07", exam: "n4", prompt: "弟に宿題を＿＿＿ました。", choices: ["手伝い", "手伝ってもらい", "手伝わせ", "手伝われ"], answerIndex: 1 },
  { id: "cek-08", exam: "n4", prompt: "彼は日本へ来て＿＿＿、日本語が上手になりました。", choices: ["以来", "最中", "以上", "以外"], answerIndex: 0 },
  { id: "cek-09", exam: "n3", prompt: "来月から新しい部署で働く＿＿＿なりました。", choices: ["ことに", "ものに", "わけに", "はずに"], answerIndex: 0 },
  { id: "cek-10", exam: "n3", prompt: "彼は朝から甘いもの＿＿＿食べています。", choices: ["ばかり", "ほど", "きり", "っきり"], answerIndex: 0 },
  { id: "cek-11", exam: "n3", prompt: "台風の影響で、明日の大会は中止＿＿＿ざるを得ない。", choices: ["する", "せ", "した", "して"], answerIndex: 1 },
  { id: "cek-12", exam: "n3", prompt: "この計画は費用がかかりすぎる＿＿＿、見直す必要がある。", choices: ["あげく", "以上", "おかげで", "どころか"], answerIndex: 1 },
];

export function suggestExam(answers: number[]): ExamId {
  for (const exam of ["n5", "n4"] as const) {
    const indices = LEVEL_CHECK_QUESTIONS.map((question, index) =>
      question.exam === exam ? index : -1,
    ).filter((index) => index >= 0);
    const correct = indices.filter(
      (index) => answers[index] === LEVEL_CHECK_QUESTIONS[index]?.answerIndex,
    ).length;
    if (correct < 3) {
      return exam;
    }
  }
  return "n3";
}
