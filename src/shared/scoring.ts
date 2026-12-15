import {
  DanmakuMessage,
  Question,
  StudentBadge,
  StudentParticipant,
  StudentScoreSummary,
  TeacherPointEntry,
} from './types';

/**
 * SOIL Class 加分版（Plus）統一定義的計分規則常數
 * 與 Supabase SQL 端 `soil_compute_standings` 保持完全一致。
 */
export const SCORE_RULES = {
  ANSWER_PARTICIPATION: 10,
  CORRECT_ANSWER_BONUS: 5,
  QUICK_TOP_N: 3,
  QUICK_ANSWER_BONUS: 5,
  DANMAKU_PER_MESSAGE: 2,
  DANMAKU_MAX_SCORE: 20,
  BADGE_BONUS: 15,
  PERFECT_MIN_QUESTIONS: 3,
  QUICK_BADGE_MIN_COUNT: 3,
  ACCURATE_MIN_GRADED: 3,
  ACCURATE_MIN_RATIO: 0.8,
  VOCAL_MIN_MESSAGES: 5,
} as const;

export interface RawAnswerForScoring {
  questionId: string;
  roundNumber: number;
  studentId: string;
  submittedAt: string;
  selectedIndices?: number[];
}

export function isMcqSelectionCorrect(
  selectedIndices: number[] | undefined,
  correctIndices: number[] | undefined
): boolean | null {
  if (!correctIndices || correctIndices.length === 0) return null;
  if (!selectedIndices || selectedIndices.length === 0) return false;
  const sel = Array.from(new Set(selectedIndices)).sort((a, b) => a - b);
  const cor = Array.from(new Set(correctIndices)).sort((a, b) => a - b);
  if (sel.length !== cor.length) return false;
  return sel.every((v, idx) => v === cor[idx]);
}

export function computeSessionStandings(input: {
  participants: Pick<StudentParticipant, 'id' | 'name'>[];
  questions: Array<{ id: string; question: Question }>;
  answers: RawAnswerForScoring[];
  messages: Pick<DanmakuMessage, 'studentId'>[];
  teacherPoints: Pick<TeacherPointEntry, 'studentId' | 'points'>[];
}): StudentScoreSummary[] {
  const totalQuestions = input.questions.length;
  const questionMap = new Map(input.questions.map((q) => [q.id, q.question]));

  // 每題第 1 輪最早送出的前 3 位不重複學生 → 搶先作答
  const quickCounts = new Map<string, number>();
  const firstRoundByQuestion = new Map<string, RawAnswerForScoring[]>();
  for (const ans of input.answers) {
    if (ans.roundNumber !== 1) continue;
    const list = firstRoundByQuestion.get(ans.questionId) || [];
    list.push(ans);
    firstRoundByQuestion.set(ans.questionId, list);
  }
  for (const list of firstRoundByQuestion.values()) {
    list.sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
    const seen = new Set<string>();
    for (const ans of list) {
      if (seen.has(ans.studentId)) continue;
      seen.add(ans.studentId);
      quickCounts.set(ans.studentId, (quickCounts.get(ans.studentId) || 0) + 1);
      if (seen.size >= SCORE_RULES.QUICK_TOP_N) break;
    }
  }

  // 每位學生的作答與對錯（跨輪同一題不重複計算參與與答對；取最新一輪作答判斷是否答對）
  const answeredQuestionsByStudent = new Map<string, Set<string>>();
  const latestMcqByStudentQuestion = new Map<
    string,
    { roundNumber: number; submittedAt: string; selectedIndices?: number[] }
  >();
  for (const ans of input.answers) {
    let qSet = answeredQuestionsByStudent.get(ans.studentId);
    if (!qSet) {
      qSet = new Set();
      answeredQuestionsByStudent.set(ans.studentId, qSet);
    }
    qSet.add(ans.questionId);

    const q = questionMap.get(ans.questionId);
    if (q?.type === 'mcq' && q.correctIndices && q.correctIndices.length > 0) {
      const key = `${ans.studentId}:${ans.questionId}`;
      const prev = latestMcqByStudentQuestion.get(key);
      if (
        !prev ||
        ans.roundNumber > prev.roundNumber ||
        (ans.roundNumber === prev.roundNumber && ans.submittedAt > prev.submittedAt)
      ) {
        latestMcqByStudentQuestion.set(key, {
          roundNumber: ans.roundNumber,
          submittedAt: ans.submittedAt,
          selectedIndices: ans.selectedIndices,
        });
      }
    }
  }

  const danmakuCounts = new Map<string, number>();
  for (const msg of input.messages) {
    danmakuCounts.set(msg.studentId, (danmakuCounts.get(msg.studentId) || 0) + 1);
  }

  const bonusTotals = new Map<string, number>();
  for (const pt of input.teacherPoints) {
    bonusTotals.set(pt.studentId, (bonusTotals.get(pt.studentId) || 0) + pt.points);
  }

  const rows: StudentScoreSummary[] = input.participants.map((p) => {
    const answeredSet = answeredQuestionsByStudent.get(p.id) || new Set<string>();
    const answeredCount = answeredSet.size;
    let gradedCount = 0;
    let correctCount = 0;

    for (const qId of answeredSet) {
      const q = questionMap.get(qId);
      if (q?.type === 'mcq' && q.correctIndices && q.correctIndices.length > 0) {
        const latest = latestMcqByStudentQuestion.get(`${p.id}:${qId}`);
        const judged = isMcqSelectionCorrect(latest?.selectedIndices, q.correctIndices);
        if (judged !== null) {
          gradedCount++;
          if (judged) correctCount++;
        }
      }
    }

    const quickCount = quickCounts.get(p.id) || 0;
    const danmakuCount = danmakuCounts.get(p.id) || 0;
    const bonusScore = bonusTotals.get(p.id) || 0;

    const autoScore =
      answeredCount * SCORE_RULES.ANSWER_PARTICIPATION +
      correctCount * SCORE_RULES.CORRECT_ANSWER_BONUS +
      quickCount * SCORE_RULES.QUICK_ANSWER_BONUS +
      Math.min(danmakuCount * SCORE_RULES.DANMAKU_PER_MESSAGE, SCORE_RULES.DANMAKU_MAX_SCORE);

    const badges: StudentBadge[] = [];
    if (totalQuestions >= SCORE_RULES.PERFECT_MIN_QUESTIONS && answeredCount >= totalQuestions) {
      badges.push({
        key: 'perfect',
        icon: '🏅',
        label: '全勤',
        detail: `${totalQuestions} 題全數作答`,
      });
    }
    if (quickCount >= SCORE_RULES.QUICK_BADGE_MIN_COUNT) {
      badges.push({
        key: 'quick',
        icon: '⚡',
        label: '手快',
        detail: `${quickCount} 次搶先作答`,
      });
    }
    if (
      gradedCount >= SCORE_RULES.ACCURATE_MIN_GRADED &&
      correctCount / gradedCount >= SCORE_RULES.ACCURATE_MIN_RATIO
    ) {
      badges.push({
        key: 'accurate',
        icon: '🎯',
        label: '神準',
        detail: `${correctCount}/${gradedCount} 題答對`,
      });
    }
    if (danmakuCount >= SCORE_RULES.VOCAL_MIN_MESSAGES) {
      badges.push({
        key: 'vocal',
        icon: '💬',
        label: '熱烈',
        detail: `${danmakuCount} 則彈幕`,
      });
    }

    const badgeScore = badges.length * SCORE_RULES.BADGE_BONUS;
    const totalScore = Math.max(0, autoScore + badgeScore + bonusScore);

    return {
      studentId: p.id,
      studentName: p.name,
      totalScore,
      autoScore,
      badgeScore,
      bonusScore,
      rank: 1,
      classSize: input.participants.length,
      badges,
      answeredCount,
      correctCount,
      gradedCount,
      quickCount,
      danmakuCount,
    };
  });

  rows.sort(
    (a, b) =>
      b.totalScore - a.totalScore ||
      b.correctCount - a.correctCount ||
      b.answeredCount - a.answeredCount ||
      a.studentName.localeCompare(b.studentName, 'zh-Hant')
  );

  let currentRank = 0;
  let lastScore: number | null = null;
  for (let i = 0; i < rows.length; i++) {
    if (lastScore === null || rows[i].totalScore !== lastScore) {
      currentRank = i + 1;
      lastScore = rows[i].totalScore;
    }
    rows[i].rank = currentRank;
    rows[i].classSize = rows.length;
  }

  return rows;
}
