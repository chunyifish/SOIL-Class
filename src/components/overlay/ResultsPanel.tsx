import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  GripVertical,
  Image as ImageIcon,
  Lightbulb,
  Loader2,
  Maximize2,
  Minimize2,
  Minus,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  ActiveQuestionState,
  AiSummaryResult,
  BatchAwardResult,
  DrawingResponse,
  TextResponse,
} from '../../shared/types';
import { useDraggable } from '../../hooks/useDraggable';

interface ResultsPanelProps {
  visible: boolean;
  activeQuestion: ActiveQuestionState | null;
  participantCount: number;
  onMinimize: () => void;
  onHoverChange: (hovering: boolean) => void;
  onDragStateChange?: (dragging: boolean) => void;
  onAwardPoints?: (studentId: string, points: number, reason?: string) => Promise<void>;
  onAwardPointsBatch?: (
    items: Array<{ studentId: string; points: number; reason: string }>
  ) => Promise<BatchAwardResult>;
  readOnly?: boolean;
  drawingResponseCount?: number;
  drawingNavigation?: React.ReactNode;
}

interface FollowUpStudent {
  studentId: string;
  studentName: string;
}

function uniqueStudents(list: FollowUpStudent[]): FollowUpStudent[] {
  const seen = new Set<string>();
  const result: FollowUpStudent[] = [];
  for (const item of list) {
    if (!item.studentId || seen.has(item.studentId)) continue;
    seen.add(item.studentId);
    result.push({ studentId: item.studentId, studentName: item.studentName });
  }
  return result;
}

const SINGLE_AWARD_OPTIONS = [2, 5];
const BATCH_AWARD_OPTIONS = [1, 2, 5];

interface FollowUpDrawerProps {
  groupKey: string;
  label: string;
  reason: string;
  students: FollowUpStudent[];
  selectedStudentId: string | null;
  pickedStudentId: string | null;
  askedIds: Set<string>;
  batchResult?: string;
  busyKey: string | null;
  notice: string;
  readOnly: boolean;
  onSelectStudent: (studentId: string | null) => void;
  onPickRandom: () => void;
  onToggleAsked: (studentId: string) => void;
  onSingleAward?: (student: FollowUpStudent, points: number, reason: string) => Promise<void>;
  onBatchAward?: (
    groupKey: string,
    students: FollowUpStudent[],
    points: number,
    reason: string
  ) => Promise<void>;
  onClose?: () => void;
}

const FollowUpDrawer: React.FC<FollowUpDrawerProps> = ({
  groupKey,
  label,
  reason,
  students,
  selectedStudentId,
  pickedStudentId,
  askedIds,
  batchResult,
  busyKey,
  notice,
  readOnly,
  onSelectStudent,
  onPickRandom,
  onToggleAsked,
  onSingleAward,
  onBatchAward,
  onClose,
}) => {
  const focusedStudent = students.find((s) => s.studentId === selectedStudentId) || null;
  const isPickedFocus = Boolean(focusedStudent && focusedStudent.studentId === pickedStudentId);
  const canSingleAward = !readOnly && Boolean(onSingleAward);
  const canBatchAward = !readOnly && Boolean(onBatchAward) && students.length > 0;
  const isBusy = busyKey !== null;

  return (
    <div
      className="border-t border-outline-variant/45 bg-surface/95 px-5 py-3.5 space-y-3"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-on-surface">
            <Users className="w-3.5 h-3.5 text-primary shrink-0" />
            <span>{label}</span>
            <span className="rounded-full bg-surface-container text-on-surface-variant px-2 py-0.5 text-[11px] font-semibold">
              {students.length} 人
            </span>
          </span>

          <button
            type="button"
            disabled={students.length === 0}
            onClick={onPickRandom}
            className="inline-flex items-center gap-1 rounded-full bg-primary hover:bg-primary-container disabled:opacity-40 text-white px-3 py-1 text-xs font-semibold transition"
          >
            <Shuffle className="w-3 h-3" />
            抽 1 位
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {canBatchAward &&
            (batchResult ? (
              <span role="status" className="text-xs font-semibold text-on-surface">
                {batchResult}
              </span>
            ) : (
              <div className="flex flex-wrap items-center gap-1">
                <span className="text-[11px] text-on-surface-variant font-medium mr-0.5">
                  整組加分：
                </span>
                {BATCH_AWARD_OPTIONS.map((pts) => (
                  <button
                    key={pts}
                    type="button"
                    disabled={isBusy}
                    onClick={() => void onBatchAward?.(groupKey, students, pts, reason)}
                    className="rounded-full bg-surface-lowest hover:bg-primary hover:text-white hover:border-primary border border-outline-variant/80 text-primary px-2.5 py-0.5 text-[11px] font-semibold transition disabled:opacity-40"
                  >
                    {busyKey === `batch:${groupKey}:${pts}` ? '加分中…' : `+${pts}`}
                  </button>
                ))}
              </div>
            ))}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-full hover:bg-surface-container text-outline hover:text-on-surface"
              title="收起名單"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {focusedStudent && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-secondary-container/45 border border-secondary/30 px-3.5 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1 rounded-full bg-primary text-white px-2.5 py-0.5 text-[11px] font-semibold shrink-0">
              {isPickedFocus && <Sparkles className="w-3 h-3" />}
              {isPickedFocus ? '抽中' : '目前'}
            </span>
            <span className="text-base font-bold text-on-surface truncate">
              {focusedStudent.studentName}
            </span>
            <button
              type="button"
              onClick={() => onToggleAsked(focusedStudent.studentId)}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium border transition shrink-0 ${
                askedIds.has(focusedStudent.studentId)
                  ? 'bg-primary/12 border-primary/35 text-primary font-semibold'
                  : 'bg-surface-lowest border-outline-variant/70 text-on-surface-variant hover:bg-surface-container'
              }`}
            >
              <Check className="w-3 h-3" />
              {askedIds.has(focusedStudent.studentId) ? '已追問' : '標記已問'}
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {canSingleAward && (
              <>
                <span className="text-[11px] text-primary font-medium">順手加分：</span>
                {SINGLE_AWARD_OPTIONS.map((pts) => (
                  <button
                    key={pts}
                    type="button"
                    disabled={isBusy}
                    onClick={() => void onSingleAward?.(focusedStudent, pts, `${reason}（追問回答）`)}
                    className="rounded-full bg-primary hover:bg-primary-container text-white px-2.5 py-1 text-xs font-semibold transition disabled:opacity-40"
                  >
                    {busyKey === `single:${focusedStudent.studentId}:${pts}` ? '…' : `+${pts} 分`}
                  </button>
                ))}
              </>
            )}
            <button
              type="button"
              onClick={() => onSelectStudent(null)}
              className="p-1 rounded-full hover:bg-black/5 text-outline hover:text-on-surface"
              title="關閉單人操作"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {notice && (
        <div className="text-[11px] font-semibold text-primary flex items-center gap-1">
          <Check className="w-3 h-3 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {students.length > 0 && (
        <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto pr-1">
          {students.map((s) => {
            const isSelected = s.studentId === selectedStudentId;
            const isAsked = askedIds.has(s.studentId);
            return (
              <button
                key={s.studentId}
                type="button"
                onClick={() => onSelectStudent(isSelected ? null : s.studentId)}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium border transition ${
                  isSelected
                    ? 'bg-primary text-white border-primary shadow-xs font-semibold'
                    : isAsked
                    ? 'bg-surface-container/70 text-outline border-outline-variant/50 line-through decoration-outline/60'
                    : 'bg-surface-lowest hover:bg-primary/8 hover:border-primary/40 text-on-surface border-outline-variant/70'
                }`}
                title={isAsked ? '已追問過（點擊可再次操作或取消標記）' : '點擊可標記已問過或順手加分'}
              >
                {isAsked && <Check className="w-3 h-3 shrink-0" />}
                <span>{s.studentName}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
const TRUE_FALSE_LETTERS = ['O', 'X'];
const CLOUD_PALETTE = [
  'text-primary bg-primary/10 border-primary/20',
  'text-on-secondary-container bg-secondary-container/75 border-secondary/20',
  'text-tertiary bg-tertiary-fixed/75 border-tertiary/20',
  'text-on-surface-variant bg-surface-container border-outline-variant/60',
];

function getTypeLabel(question: ActiveQuestionState['question']): string {
  switch (question.type) {
    case 'mcq':
      if (question.isTrueFalse) return '是非';
      return question.allowMultiple ? '多選' : '單選';
    case 'wordcloud':
      return '文字雲';
    case 'short_answer':
      return '簡答';
    case 'pin':
      return '點圖';
    case 'drawing':
      return '手繪';
    default:
      return '互動';
  }
}

const PIN_COLORS = [
  '#004724',
  '#dc2626',
  '#2563eb',
  '#d97706',
  '#7c3aed',
  '#0891b2',
  '#db2777',
  '#3f6a00',
];

const DRAWINGS_PER_BATCH = 12;

const DrawingArtwork: React.FC<{
  drawing: DrawingResponse;
  backgroundUrl?: string;
  preview?: boolean;
}> = ({ drawing, backgroundUrl, preview }) => (
  <div className="relative aspect-video w-full overflow-hidden bg-white">
    {drawing.inkOnly && backgroundUrl && (
      <img
        src={backgroundUrl}
        alt=""
        loading={preview ? 'lazy' : 'eager'}
        className="absolute inset-0 h-full w-full object-contain"
      />
    )}
    <img
      src={drawing.imageDataUrl}
      alt={`${drawing.studentName} 的作品`}
      loading={preview ? 'lazy' : 'eager'}
      decoding="async"
      className="absolute inset-0 h-full w-full object-contain"
    />
  </div>
);

export const ResultsPanel: React.FC<ResultsPanelProps> = ({
  visible,
  activeQuestion,
  participantCount,
  onMinimize,
  onHoverChange,
  onDragStateChange,
  onAwardPoints,
  onAwardPointsBatch,
  readOnly = false,
  drawingResponseCount,
  drawingNavigation,
}) => {
  const [spotlightText, setSpotlightText] = useState<TextResponse | null>(null);
  const [spotlightDrawingId, setSpotlightDrawingId] = useState<string | null>(null);
  const [drawingLimit, setDrawingLimit] = useState(DRAWINGS_PER_BATCH);
  const [showScreenshot, setShowScreenshot] = useState(false);
  const [aiSummary, setAiSummary] = useState<AiSummaryResult | null>(null);
  const [summarizing, setSummarizing] = useState(false);
  const [summaryError, setSummaryError] = useState('');
  const [showPinNames, setShowPinNames] = useState(true);
  const [isFullscreenSize, setIsFullscreenSize] = useState(false);
  const [expandedMcqIndices, setExpandedMcqIndices] = useState<Record<number, boolean>>({});
  const [selectedWordKey, setSelectedWordKey] = useState<string | null>(null);
  const [selectedStudentByGroup, setSelectedStudentByGroup] = useState<Record<string, string | null>>({});
  const [pickedStudentByGroup, setPickedStudentByGroup] = useState<Record<string, string | null>>({});
  const [askedIds, setAskedIds] = useState<Set<string>>(() => new Set());
  const [batchResults, setBatchResults] = useState<Record<string, string>>({});
  const batchRound = useRef(0);
  const [awardBusyKey, setAwardBusyKey] = useState<string | null>(null);
  const [awardNotice, setAwardNotice] = useState<{ groupKey: string; text: string } | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const { dragHandleProps, transformStyle, isDragging, resetPosition } = useDraggable(
    visible,
    onDragStateChange
  );

  const activeQId = activeQuestion?.question.id;
  const activeRound = activeQuestion?.roundNumber;
  const [editingCorrect, setEditingCorrect] = useState(false);
  const [draftCorrect, setDraftCorrect] = useState<number[]>([]);
  const [savingCorrect, setSavingCorrect] = useState(false);
  const [correctError, setCorrectError] = useState('');

  useEffect(() => {
    setAiSummary(null);
    setSummaryError('');
    setShowScreenshot(false);
    setEditingCorrect(false);
    setCorrectError('');
    setSavingCorrect(false);
  }, [activeQId]);

  useEffect(() => {
    setSpotlightText(null);
    setSpotlightDrawingId(null);
    setDrawingLimit(DRAWINGS_PER_BATCH);
    setExpandedMcqIndices({});
    setSelectedWordKey(null);
    setSelectedStudentByGroup({});
    setPickedStudentByGroup({});
    setAskedIds(new Set());
    batchRound.current++;
    setBatchResults({});
    setAwardBusyKey(null);
    setAwardNotice(null);
  }, [activeQId, activeRound]);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const flashNotice = (groupKey: string, text: string) => {
    setAwardNotice({ groupKey, text });
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      setAwardNotice((prev) => (prev?.groupKey === groupKey && prev.text === text ? null : prev));
    }, 2600);
  };

  const toggleAsked = (studentId: string) => {
    setAskedIds((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) next.delete(studentId);
      else next.add(studentId);
      return next;
    });
  };

  const handlePickRandom = (groupKey: string, students: FollowUpStudent[]) => {
    if (students.length === 0) return;
    const unasked = students.filter((s) => !askedIds.has(s.studentId));
    const pool = unasked.length > 0 ? unasked : students;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    setPickedStudentByGroup((prev) => ({ ...prev, [groupKey]: chosen.studentId }));
    setSelectedStudentByGroup((prev) => ({ ...prev, [groupKey]: chosen.studentId }));
  };

  const handleSingleAward = async (
    groupKey: string,
    student: FollowUpStudent,
    points: number,
    reason: string
  ) => {
    if (readOnly || !onAwardPoints) return;
    setAwardBusyKey(`single:${student.studentId}:${points}`);
    try {
      await onAwardPoints(student.studentId, points, reason);
      setAskedIds((prev) => {
        const next = new Set(prev);
        next.add(student.studentId);
        return next;
      });
      flashNotice(groupKey, `已給 ${student.studentName} +${points} 分`);
    } catch {
      flashNotice(groupKey, `加分失敗，請稍後再試`);
    } finally {
      setAwardBusyKey(null);
    }
  };

  const handleBatchAward = async (
    groupKey: string,
    students: FollowUpStudent[],
    points: number,
    reason: string
  ) => {
    if (readOnly || !onAwardPointsBatch || students.length === 0) return;
    if (batchResults[groupKey] || awardBusyKey) return;
    const round = batchRound.current;
    setAwardBusyKey(`batch:${groupKey}:${points}`);
    setAwardNotice(null);
    try {
      const items = students.map((s) => ({
        studentId: s.studentId,
        points,
        reason,
      }));
      const { confirmed, unsent } = await onAwardPointsBatch(items);
      if (round !== batchRound.current) return;
      const unknown = items.length - confirmed - unsent;
      const message = [
        `已確認 ${confirmed}/${items.length} 人各 +${points} 分`,
        unknown > 0 && `${unknown} 人未確認`,
        unsent > 0 && `${unsent} 人未送出`,
        confirmed < items.length && '請核對計分紀錄',
      ].filter(Boolean).join('，');
      setBatchResults((prev) => ({ ...prev, [groupKey]: message }));
    } catch {
      if (round === batchRound.current) {
        setBatchResults((prev) => ({ ...prev, [groupKey]: '加分未確認，請核對計分紀錄' }));
      }
    } finally {
      if (round === batchRound.current) setAwardBusyKey(null);
    }
  };

  const handleSummarize = async () => {
    setSummarizing(true);
    setSummaryError('');
    try {
      const res = await window.soilAPI?.summarizeActiveShortAnswers();
      if (res) setAiSummary(res);
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      setSummaryError(raw.replace(/^Error invoking remote method '[^']+':\s*/i, ''));
    } finally {
      setSummarizing(false);
    }
  };

  const wordCloudItems = useMemo(() => {
    if (!activeQuestion || activeQuestion.question.type !== 'wordcloud') return [];
    const map = new Map<
      string,
      { key: string; label: string; count: number; students: FollowUpStudent[] }
    >();
    for (const r of activeQuestion.textResponses) {
      const normalized = r.text.trim().toLowerCase();
      if (!normalized) continue;
      const existing = map.get(normalized);
      if (existing) {
        existing.count++;
        if (r.studentId && !existing.students.some((s) => s.studentId === r.studentId)) {
          existing.students.push({ studentId: r.studentId, studentName: r.studentName });
        }
      } else {
        map.set(normalized, {
          key: normalized,
          label: r.text.trim(),
          count: 1,
          students: r.studentId ? [{ studentId: r.studentId, studentName: r.studentName }] : [],
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [activeQuestion]);

  const selectedWordItem = wordCloudItems.find((item) => item.key === selectedWordKey) || null;

  if (!visible || !activeQuestion) return null;

  const {
    question,
    status,
    roundNumber,
    previousRound,
    showCorrectAnswer,
    mcqResponses,
    textResponses,
    pinResponses,
    drawingResponses,
  } = activeQuestion;
  const spotlightDrawing = drawingResponses.find((drawing) => drawing.studentId === spotlightDrawingId);

  const responseCount =
    question.type === 'mcq'
      ? mcqResponses.length
      : question.type === 'pin'
      ? pinResponses.length
      : question.type === 'drawing'
      ? drawingResponseCount ?? drawingResponses.length
      : question.type === 'wordcloud'
      ? new Set(textResponses.map((r) => r.studentId)).size
      : textResponses.length;

  const maxWordCount = wordCloudItems[0]?.count || 1;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 pb-20 pointer-events-none">
      <div
        data-overlay-interactive="true"
        data-draggable-root="true"
        style={transformStyle}
        className={`pointer-events-auto flex flex-col rounded-2xl bg-surface-lowest/97 text-on-surface border border-outline-variant/70 shadow-2xl backdrop-blur-xl overflow-hidden transition-[width,height,max-width] duration-200 ${
          isFullscreenSize
            ? 'w-[96vw] h-[88vh] max-w-none'
            : 'w-[90vw] max-w-6xl min-h-[66vh] max-h-[86vh]'
        } ${isDragging ? 'ring-2 ring-primary/40' : ''}`}
        onMouseEnter={() => onHoverChange(true)}
        onMouseLeave={() => onHoverChange(false)}
      >
        {/* Stitch Overlay Header — Drag Handle */}
        <div
          {...dragHandleProps}
          className="px-6 pt-5 pb-4 border-b border-outline-variant/40 bg-surface/75 space-y-3 cursor-grab active:cursor-grabbing select-none"
          title="按住標題列可自由拖曳移動視窗"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <GripVertical className="w-3.5 h-3.5 text-outline shrink-0" />
              <span className="rounded-full bg-surface-container text-on-surface-variant px-2.5 py-0.5 font-medium">
                {getTypeLabel(question)}
                {roundNumber > 1 ? `・第 ${roundNumber} 輪` : ''}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-medium ${
                  status === 'collecting'
                    ? 'bg-secondary-container text-on-secondary-container'
                    : 'bg-surface-container text-outline'
                }`}
              >
                {status === 'collecting' && (
                  <span className="w-1.5 h-1.5 rounded-full bg-secondary" />
                )}
                {status === 'collecting' ? '作答中' : '已停止'}
              </span>
              <span className="text-on-surface-variant">
                {question.type === 'wordcloud' ? (
                  <>
                    已回答 <strong className="text-on-surface font-semibold">{responseCount}</strong>
                    {participantCount > 0 ? ` / ${participantCount} 人` : ' 人'}・共{' '}
                    <strong className="text-on-surface font-semibold">{textResponses.length}</strong> 詞
                  </>
                ) : (
                  <>
                    已收到 <strong className="text-on-surface font-semibold">{responseCount}</strong>
                    {participantCount > 0 ? ` / ${participantCount} 份` : ' 份'}
                  </>
                )}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {activeQuestion.screenshotDataUrl && question.type !== 'pin' && (
                <button
                  type="button"
                  onClick={() => setShowScreenshot((s) => !s)}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium border transition ${
                    showScreenshot
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface-lowest hover:bg-surface-container text-on-surface-variant border-outline-variant/70'
                  }`}
                >
                  <ImageIcon className="w-3 h-3" />
                  {showScreenshot ? '看統計' : '看截圖'}
                </button>
              )}

              {question.type === 'pin' && (
                <button
                  type="button"
                  onClick={() => setShowPinNames((v) => !v)}
                  className="rounded-full bg-surface-lowest hover:bg-surface-container text-on-surface-variant border border-outline-variant/70 px-3 py-1 text-xs font-medium transition"
                >
                  {showPinNames ? '隱藏姓名' : '顯示姓名'}
                </button>
              )}

              {!readOnly && <button
                type="button"
                onClick={() => window.soilAPI?.rerunActiveQuestion()}
                className="inline-flex items-center gap-1 rounded-full bg-surface-lowest hover:bg-surface-container text-on-surface-variant border border-outline-variant/70 px-3 py-1 text-xs font-medium transition"
                title="清空本輪重做一次，並保留上輪人數作對照"
              >
                <RotateCcw className="w-3 h-3" />
                再做一次
              </button>}

              {!readOnly && question.type === 'mcq' && (question.correctIndices?.length || 0) === 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setCorrectError('');
                    if (!editingCorrect) {
                      setDraftCorrect([]);
                    }
                    setEditingCorrect((v) => !v);
                  }}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium border transition ${
                    editingCorrect
                      ? 'bg-primary text-white border-primary font-semibold'
                      : 'bg-primary/10 hover:bg-primary/16 text-primary border-primary/30 font-semibold'
                  }`}
                  title="設定本題正解並同步更新答對計分"
                >
                  <Check className="w-3 h-3" />
                  設定正解
                </button>
              )}

              {question.type === 'mcq' && (question.correctIndices?.length || 0) > 0 && (
                <button
                  type="button"
                  onClick={() => window.soilAPI?.toggleCorrectAnswer()}
                  className={`rounded-full px-3 py-1 text-xs font-medium border transition ${
                    showCorrectAnswer
                      ? 'bg-primary/12 text-primary border-primary/40 font-semibold'
                      : 'bg-surface-lowest hover:bg-surface-container text-on-surface-variant border-outline-variant/70'
                  }`}
                >
                  {showCorrectAnswer ? '隱藏正解' : '顯示正解'}
                </button>
              )}

              {(question.type === 'short_answer' || question.type === 'wordcloud') &&
                textResponses.length > 0 && (
                  <button
                    type="button"
                    disabled={summarizing}
                    onClick={handleSummarize}
                    className="inline-flex items-center gap-1 rounded-full bg-primary/10 hover:bg-primary/15 border border-primary/25 text-primary px-3 py-1 text-xs font-semibold transition disabled:opacity-50"
                  >
                    {summarizing ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Sparkles className="w-3 h-3" />
                    )}
                    {summarizing ? '歸納中...' : aiSummary ? '重新 AI 歸納' : 'AI 歸納觀點'}
                  </button>
                )}

              {!readOnly && (status === 'collecting' ? (
                <button
                  type="button"
                  onClick={() => window.soilAPI?.closeQuestion()}
                  className="rounded-full bg-[#ffdad6] hover:bg-[#ffc6bf] text-[#93000a] px-3 py-1 text-xs font-medium transition"
                >
                  停止作答
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => window.soilAPI?.reopenQuestion()}
                  className="inline-flex items-center gap-1 rounded-full bg-primary hover:bg-primary-container text-white px-3 py-1 text-xs font-medium transition"
                >
                  <Play className="w-3 h-3 fill-current" />
                  繼續作答
                </button>
              ))}

              <button
                type="button"
                onClick={() => {
                  setIsFullscreenSize((v) => !v);
                  resetPosition();
                }}
                className="p-1.5 rounded-full hover:bg-surface-container text-on-surface-variant"
                title={isFullscreenSize ? '恢復標準大視窗' : '放大至近全螢幕'}
              >
                {isFullscreenSize ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                onClick={onMinimize}
                className="p-1.5 rounded-full hover:bg-surface-container text-on-surface-variant"
                title="隱藏結果視窗（可隨時從下方工具列再顯示）"
              >
                <Minus className="w-4 h-4" />
              </button>

              {!readOnly && <button
                type="button"
                onClick={() => window.soilAPI?.clearActiveQuestion()}
                className="p-1.5 rounded-full hover:bg-surface-container text-on-surface-variant hover:text-[#93000a]"
                title="結束本題"
              >
                <X className="w-4 h-4" />
              </button>}
            </div>
          </div>

          <h2 className="font-headline text-2xl sm:text-3xl font-bold text-on-surface leading-snug">
            {question.title}
          </h2>
        </div>

        {/* Body — Classroom-Readable Enlarged Results */}
        <div className="flex-1 overflow-y-auto p-6 sm:p-8 bg-surface-lowest/85 space-y-5">
          {!readOnly && editingCorrect && question.type === 'mcq' && (
            <div className="rounded-2xl bg-primary/6 border border-primary/25 px-5 py-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-primary">
                  <Check className="w-4 h-4" />
                  <span>設定本題正解</span>
                  <span className="text-xs font-normal text-on-surface-variant">
                    （{question.allowMultiple ? '多選，可點選多個選項' : '單選，點選正確選項'}，套用後自動重算答對計分）
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingCorrect(false);
                    setCorrectError('');
                  }}
                  className="text-xs text-on-surface-variant hover:text-on-surface px-2 py-0.5 rounded-full hover:bg-black/5"
                >
                  取消
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(question.options || []).map((opt, idx) => {
                  const isTrueFalse = Boolean(question.isTrueFalse);
                  const letter = isTrueFalse
                    ? TRUE_FALSE_LETTERS[idx] || String(idx + 1)
                    : String.fromCharCode(65 + idx);
                  const selected = draftCorrect.includes(idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={savingCorrect}
                      onClick={() => {
                        setDraftCorrect((prev) => {
                          if (question.allowMultiple) {
                            return prev.includes(idx)
                              ? prev.filter((n) => n !== idx)
                              : [...prev, idx].sort((a, b) => a - b);
                          }
                          return prev.includes(idx) ? [] : [idx];
                        });
                      }}
                      className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold border transition ${
                        selected
                          ? 'bg-primary text-white border-primary shadow-xs'
                          : 'bg-surface-lowest hover:bg-surface-container text-on-surface border-outline-variant/80'
                      }`}
                      title={opt}
                    >
                      <span className="font-label">{letter}</span>
                      <span className="max-w-[14rem] truncate font-normal">
                        {isTrueFalse ? (idx === 0 ? '是' : '否') : opt}
                      </span>
                    </button>
                  );
                })}
              </div>

              {correctError && (
                <div className="rounded-xl bg-[#ffdad6]/85 text-[#93000a] px-3.5 py-2 text-xs flex items-center gap-2">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{correctError}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <button
                  type="button"
                  disabled={savingCorrect || draftCorrect.length === 0}
                  onClick={async () => {
                    setSavingCorrect(true);
                    setCorrectError('');
                    try {
                      await window.soilAPI?.setCorrectAnswer(draftCorrect, true);
                      setEditingCorrect(false);
                    } catch (err) {
                      const raw = err instanceof Error ? err.message : String(err);
                      setCorrectError(raw.replace(/^Error invoking remote method '[^']+':\s*(?:Error:\s*)?/, ''));
                    } finally {
                      setSavingCorrect(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-primary hover:bg-primary-container text-white px-4 py-1.5 text-xs font-semibold transition disabled:opacity-50"
                >
                  {savingCorrect ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  套用並顯示正解
                </button>

                {draftCorrect.length > 0 && (
                  <button
                    type="button"
                    disabled={savingCorrect}
                    onClick={async () => {
                      setSavingCorrect(true);
                      setCorrectError('');
                      try {
                        await window.soilAPI?.setCorrectAnswer(draftCorrect, false);
                        setEditingCorrect(false);
                      } catch (err) {
                        const raw = err instanceof Error ? err.message : String(err);
                        setCorrectError(raw.replace(/^Error invoking remote method '[^']+':\s*(?:Error:\s*)?/, ''));
                      } finally {
                        setSavingCorrect(false);
                      }
                    }}
                    className="rounded-full bg-surface-lowest hover:bg-surface-container text-on-surface-variant border border-outline-variant/80 px-3.5 py-1.5 text-xs font-medium transition disabled:opacity-50"
                  >
                    僅儲存（暫不顯示）
                  </button>
                )}
              </div>
            </div>
          )}

          {summaryError && (
            <div className="rounded-xl bg-[#ffdad6]/80 text-[#93000a] px-4 py-3 text-xs flex items-center justify-between gap-2">
              <span>{summaryError}</span>
              <button
                type="button"
                onClick={() => setSummaryError('')}
                className="p-0.5 rounded-full hover:bg-black/5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {aiSummary && (
            <div className="rounded-2xl bg-surface border border-primary/25 p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-primary">
                  <Sparkles className="w-3.5 h-3.5" />
                  Gemini AI 全班觀點即時歸納
                </span>
                <button
                  type="button"
                  onClick={() => setAiSummary(null)}
                  className="text-xs text-outline hover:text-on-surface"
                >
                  收起摘要
                </button>
              </div>
              <p className="text-sm font-medium text-on-surface leading-relaxed">
                {aiSummary.overview}
              </p>

              {aiSummary.keyThemes.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {aiSummary.keyThemes.map((t, i) => (
                    <div
                      key={i}
                      className="rounded-xl bg-surface-lowest border border-outline-variant/60 p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-primary">{t.theme}</span>
                        <span className="rounded-full bg-secondary-container/70 text-on-secondary-container px-2 py-0.5 text-[10px] font-semibold shrink-0">
                          {t.countEstimate}
                        </span>
                      </div>
                      <p className="text-xs text-on-surface-variant leading-relaxed">{t.detail}</p>
                    </div>
                  ))}
                </div>
              )}

              {aiSummary.misconceptions.length > 0 && (
                <div className="rounded-xl bg-tertiary-fixed/50 border border-tertiary/15 px-3.5 py-2.5 text-xs text-on-tertiary-fixed space-y-1">
                  <div className="font-semibold inline-flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" />
                    可趁機釐清的迷思：
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5">
                    {aiSummary.misconceptions.map((m, i) => (
                      <li key={i}>{m}</li>
                    ))}
                  </ul>
                </div>
              )}

              {aiSummary.teachingTip && (
                <div className="rounded-xl bg-primary/[0.06] px-3.5 py-2.5 text-xs text-primary flex items-start gap-2">
                  <Lightbulb className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{aiSummary.teachingTip}</span>
                </div>
              )}
            </div>
          )}
          {showScreenshot && activeQuestion.screenshotDataUrl ? (
            <div className="flex justify-center">
              <img
                src={activeQuestion.screenshotDataUrl}
                alt="簡報截圖"
                className="max-h-[68vh] rounded-xl border border-outline-variant/60"
              />
            </div>
          ) : question.type === 'mcq' ? (
            <div className="space-y-4">
              {(question.options || ['A', 'B', 'C', 'D']).map((opt, idx) => {
                const optionStudents = uniqueStudents(
                  mcqResponses
                    .filter((r) => r.selectedIndices.includes(idx))
                    .map((r) => ({ studentId: r.studentId, studentName: r.studentName }))
                );
                const count = mcqResponses.filter((r) => r.selectedIndices.includes(idx)).length;
                const total = mcqResponses.length || 1;
                const pct = mcqResponses.length > 0 ? Math.round((count / total) * 100) : 0;
                const isCorrect = Boolean(question.correctIndices?.includes(idx));
                const highlightCorrect = showCorrectAnswer && isCorrect;
                const optionLetter = question.isTrueFalse
                  ? TRUE_FALSE_LETTERS[idx] || String(idx + 1)
                  : OPTION_LETTERS[idx] || String(idx + 1);
                const groupKey = `mcq:${idx}`;
                const isExpanded = Boolean(expandedMcqIndices[idx]) && optionStudents.length > 0;

                return (
                  <div
                    key={idx}
                    className={`overflow-hidden rounded-2xl border transition-all ${
                      highlightCorrect
                        ? 'border-primary ring-1 ring-primary/30 bg-primary/[0.04]'
                        : isExpanded
                        ? 'border-primary/50 bg-surface-lowest shadow-sm'
                        : 'border-outline-variant/75 bg-surface-lowest'
                    }`}
                  >
                    <button
                      type="button"
                      disabled={optionStudents.length === 0}
                      onClick={() =>
                        setExpandedMcqIndices((prev) => ({
                          ...prev,
                          [idx]: !prev[idx],
                        }))
                      }
                      className={`relative block w-full text-left overflow-hidden ${
                        optionStudents.length > 0
                          ? 'cursor-pointer hover:brightness-[0.985]'
                          : 'cursor-default'
                      }`}
                      title={
                        optionStudents.length > 0
                          ? isExpanded
                            ? '點擊收起此選項名單'
                            : '點擊查看選擇此選項的同學、抽 1 位或整組加分'
                          : undefined
                      }
                    >
                      {/* Embedded Progress Fill */}
                      <div
                        className={`absolute inset-y-0 left-0 transition-all duration-500 ${
                          highlightCorrect ? 'bg-primary/18' : 'bg-primary/12'
                        }`}
                        style={{ width: `${pct}%` }}
                      />

                      <div className="relative z-10 flex items-center justify-between gap-4 px-5 pt-4 pb-3.5">
                        <div className="flex items-center gap-4 min-w-0">
                          <span
                            className={`w-10 h-10 rounded-full flex items-center justify-center font-label font-bold text-base shrink-0 ${
                              highlightCorrect
                                ? 'bg-primary text-white shadow-xs'
                                : count > 0
                                ? 'bg-primary/14 text-primary border border-primary/25'
                                : 'bg-surface-low text-on-surface-variant border border-outline-variant/60'
                            }`}
                          >
                            {optionLetter}
                          </span>
                          <span
                            className={`text-lg sm:text-xl font-semibold ${
                              highlightCorrect ? 'text-primary' : 'text-on-surface'
                            }`}
                          >
                            {opt}
                          </span>
                          {highlightCorrect && (
                            <span className="rounded-full bg-primary text-white px-3 py-1 text-xs font-bold shrink-0 shadow-xs">
                              正解
                            </span>
                          )}
                        </div>

                        <div
                          className={`flex items-center gap-2 font-label text-base sm:text-lg shrink-0 ${
                            highlightCorrect
                              ? 'font-bold text-primary'
                              : count > 0
                              ? 'font-semibold text-primary'
                              : 'font-medium text-on-surface-variant'
                          }`}
                        >
                          <span>
                            {previousRound?.mcqOptionCounts
                              ? `上輪 ${previousRound.mcqOptionCounts[idx] ?? 0} → `
                              : ''}
                            {count} 人（{pct}%）
                          </span>
                          {optionStudents.length > 0 &&
                            (isExpanded ? (
                              <ChevronUp className="w-4 h-4 opacity-70" />
                            ) : (
                              <ChevronDown className="w-4 h-4 opacity-70" />
                            ))}
                        </div>
                      </div>

                      {/* Clear Bottom Bar Chart Track */}
                      <div className="relative z-10 h-2 w-full bg-surface-container">
                        <div
                          className={`h-full transition-all duration-500 ${
                            highlightCorrect ? 'bg-primary' : 'bg-primary/65'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </button>

                    {isExpanded && (
                      <FollowUpDrawer
                        groupKey={groupKey}
                        label={`選項 ${optionLetter}`}
                        reason={`選項 ${optionLetter} 加分`}
                        students={optionStudents}
                        selectedStudentId={selectedStudentByGroup[groupKey] ?? null}
                        pickedStudentId={pickedStudentByGroup[groupKey] ?? null}
                        askedIds={askedIds}
                        batchResult={batchResults[groupKey]}
                        busyKey={awardBusyKey}
                        notice={awardNotice?.groupKey === groupKey ? awardNotice.text : ''}
                        readOnly={readOnly}
                        onSelectStudent={(studentId) =>
                          setSelectedStudentByGroup((prev) => ({ ...prev, [groupKey]: studentId }))
                        }
                        onPickRandom={() => handlePickRandom(groupKey, optionStudents)}
                        onToggleAsked={toggleAsked}
                        onSingleAward={
                          onAwardPoints
                            ? (student, pts, reason) =>
                                handleSingleAward(groupKey, student, pts, reason)
                            : undefined
                        }
                        onBatchAward={onAwardPointsBatch ? handleBatchAward : undefined}
                      />
                    )}
                  </div>
                );
              })}

              {mcqResponses.length > 0 && (
                <div className="text-center text-xs text-outline">
                  {readOnly
                    ? '點擊任一選項可查看名單或隨機抽 1 位同學'
                    : '點擊任一選項可展開名單、隨機抽 1 位追問或整組加分'}
                </div>
              )}

              {showCorrectAnswer && question.explanation && (
                <div className="mt-4 rounded-2xl bg-secondary-container/45 border border-secondary/25 px-5 py-4 text-base text-on-surface leading-relaxed">
                  <span className="font-bold text-primary">正解講評：</span>
                  {question.explanation}
                </div>
              )}
            </div>
          ) : question.type === 'wordcloud' ? (
            wordCloudItems.length === 0 ? (
              <div className="py-24 text-center text-base text-outline">
                等待學生輸入關鍵字中...
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-center gap-4 py-8">
                  {wordCloudItems.map((item, idx) => {
                    const ratio = item.count / maxWordCount;
                    const fontSize = Math.round(24 + ratio * 44);
                    const isSelected = item.key === selectedWordKey;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() =>
                          setSelectedWordKey((prev) => (prev === item.key ? null : item.key))
                        }
                        className={`inline-flex items-baseline gap-2 rounded-full border px-5 py-2 font-semibold transition-all cursor-pointer ${
                          CLOUD_PALETTE[idx % CLOUD_PALETTE.length]
                        } ${
                          isSelected
                            ? 'ring-2 ring-primary ring-offset-2 scale-[1.03] shadow-sm'
                            : 'hover:scale-[1.03] hover:shadow-xs'
                        }`}
                        style={{ fontSize: `${fontSize}px`, lineHeight: 1.25 }}
                        title="點擊查看輸入此關鍵字的同學、抽 1 位或整組加分"
                      >
                        <span>{item.label}</span>
                        {item.count > 1 && (
                          <span className="text-sm opacity-65">×{item.count}</span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {selectedWordItem ? (
                  <div className="rounded-2xl border border-primary/40 overflow-hidden shadow-sm">
                    <FollowUpDrawer
                      groupKey={`wc:${selectedWordItem.key}`}
                      label={`關鍵字「${selectedWordItem.label}」`}
                      reason={`文字雲「${selectedWordItem.label}」加分`}
                      students={selectedWordItem.students}
                      selectedStudentId={selectedStudentByGroup[`wc:${selectedWordItem.key}`] ?? null}
                      pickedStudentId={pickedStudentByGroup[`wc:${selectedWordItem.key}`] ?? null}
                      askedIds={askedIds}
                      batchResult={batchResults[`wc:${selectedWordItem.key}`]}
                      busyKey={awardBusyKey}
                      notice={
                        awardNotice?.groupKey === `wc:${selectedWordItem.key}`
                          ? awardNotice.text
                          : ''
                      }
                      readOnly={readOnly}
                      onSelectStudent={(studentId) =>
                        setSelectedStudentByGroup((prev) => ({
                          ...prev,
                          [`wc:${selectedWordItem.key}`]: studentId,
                        }))
                      }
                      onPickRandom={() =>
                        handlePickRandom(`wc:${selectedWordItem.key}`, selectedWordItem.students)
                      }
                      onToggleAsked={toggleAsked}
                      onSingleAward={
                        onAwardPoints
                          ? (student, pts, reason) =>
                              handleSingleAward(`wc:${selectedWordItem.key}`, student, pts, reason)
                          : undefined
                      }
                      onBatchAward={onAwardPointsBatch ? handleBatchAward : undefined}
                      onClose={() => setSelectedWordKey(null)}
                    />
                  </div>
                ) : (
                  <div className="text-center text-xs text-outline">
                    {readOnly
                      ? '點擊任一關鍵字可查看輸入同學或隨機抽 1 位'
                      : '點擊任一關鍵字可展開名單、隨機抽 1 位追問或整組加分'}
                  </div>
                )}
              </div>
            )
          ) : question.type === 'short_answer' ? (
            textResponses.length === 0 ? (
              <div className="py-24 text-center text-base text-outline">
                等待學生送出簡答卡片中...
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {textResponses.map((r) => {
                  const isAsked = askedIds.has(r.studentId);
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setSpotlightText(r)}
                      className={`text-left rounded-2xl border p-5 transition group flex flex-col justify-between gap-4 ${
                        isAsked
                          ? 'bg-surface/70 border-primary/25 hover:border-primary/50'
                          : 'bg-surface hover:bg-primary/5 border-outline-variant/60 hover:border-primary/50'
                      }`}
                    >
                      <p className="text-base sm:text-lg text-on-surface leading-relaxed whitespace-pre-wrap break-words">
                        {r.text}
                      </p>
                      <div className="flex items-center justify-between gap-2 text-xs text-outline">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-semibold text-primary text-sm truncate">
                            {r.studentName}
                          </span>
                          {isAsked && (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-primary/10 text-primary px-2 py-0.5 text-[10px] font-semibold shrink-0">
                              <Check className="w-2.5 h-2.5" />
                              已追問
                            </span>
                          )}
                        </div>
                        <Maximize2 className="w-4 h-4 opacity-0 group-hover:opacity-100 transition shrink-0" />
                      </div>
                    </button>
                  );
                })}
              </div>
            )
          ) : question.type === 'pin' ? (
            <div className="space-y-3">
              <div className="relative w-full rounded-2xl overflow-hidden border border-outline-variant/70 bg-surface-low">
                {activeQuestion.screenshotDataUrl ? (
                  <img
                    src={activeQuestion.screenshotDataUrl}
                    alt="圖上點選底圖"
                    className="w-full max-h-[68vh] object-contain block mx-auto select-none"
                  />
                ) : (
                  <div className="aspect-video flex items-center justify-center text-base text-outline">
                    無底圖
                  </div>
                )}

                {pinResponses.map((p, idx) => {
                  const pinColor = PIN_COLORS[idx % PIN_COLORS.length];
                  return (
                    <div
                      key={p.studentId}
                      style={{
                        left: `${p.x * 100}%`,
                        top: `${p.y * 100}%`,
                      }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 group"
                      title={p.studentName}
                    >
                      <span
                        className="block w-5 h-5 rounded-full border-2 border-white shadow-md"
                        style={{ backgroundColor: pinColor }}
                      />
                      {showPinNames && (
                        <span className="absolute left-1/2 -translate-x-1/2 top-5 whitespace-nowrap rounded-full bg-on-surface/88 text-white px-2.5 py-0.5 text-xs font-semibold shadow">
                          {p.studentName}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="text-center text-sm text-outline">
                {pinResponses.length === 0
                  ? '等待學生在圖片上點擊標記...'
                  : `已於原圖疊加顯示 ${pinResponses.length} 位學生的標點位置`}
              </div>
            </div>
          ) : drawingResponses.length === 0 ? (
            <div className="py-24 text-center text-base text-outline">
              等待學生送出圖片手繪標註...
            </div>
          ) : (
            <div className="space-y-5">
              <div
                className={`grid gap-5 ${
                  drawingResponses.length === 1
                    ? 'grid-cols-1 max-w-4xl mx-auto'
                    : drawingResponses.length <= 4
                    ? 'grid-cols-1 md:grid-cols-2'
                    : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
                }`}
              >
                {drawingResponses.slice(0, drawingLimit).map((d) => {
                  const isAsked = askedIds.has(d.studentId);
                  return (
                    <button
                      key={d.studentId}
                      type="button"
                      onClick={() => setSpotlightDrawingId(d.studentId)}
                      className={`rounded-2xl overflow-hidden bg-surface border hover:border-primary transition group text-left shadow-sm ${
                        isAsked ? 'border-primary/35' : 'border-outline-variant/60'
                      }`}
                    >
                      <DrawingArtwork drawing={d} backgroundUrl={activeQuestion.screenshotDataUrl} preview />
                      <div className="px-4 py-3 flex items-center justify-between gap-2 text-sm border-t border-outline-variant/40">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-semibold text-primary truncate">{d.studentName}</span>
                          {isAsked && (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-primary/10 text-primary px-2 py-0.5 text-[10px] font-semibold shrink-0">
                              <Check className="w-2.5 h-2.5" />
                              已追問
                            </span>
                          )}
                        </div>
                        <span className="text-outline group-hover:text-on-surface shrink-0">
                          點此全螢幕放大
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
              {drawingResponses.length > drawingLimit && (
                <button
                  type="button"
                  onClick={() => setDrawingLimit((limit) => limit + DRAWINGS_PER_BATCH)}
                  className="mx-auto block rounded-full bg-surface-container px-5 py-2 text-sm font-semibold"
                >
                  顯示更多作品（{drawingLimit}／{drawingResponses.length}）
                </button>
              )}
              {drawingNavigation}
            </div>
          )}
        </div>
      </div>

      {/* Spotlight Text */}
      {spotlightText && (
        <div
          data-overlay-interactive="true"
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-on-surface/40 backdrop-blur-xs p-8"
          onClick={() => setSpotlightText(null)}
          onMouseEnter={() => onHoverChange(true)}
          onMouseLeave={() => onHoverChange(false)}
        >
          <div
            className="max-w-4xl w-full rounded-3xl bg-surface-lowest border border-outline-variant/70 p-10 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-primary/10 text-primary px-4 py-1.5 text-sm font-semibold">
                  {spotlightText.studentName}
                </span>
                <button
                  type="button"
                  onClick={() => toggleAsked(spotlightText.studentId)}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium border transition ${
                    askedIds.has(spotlightText.studentId)
                      ? 'bg-primary/12 border-primary/35 text-primary font-semibold'
                      : 'bg-surface-lowest border-outline-variant/70 text-on-surface-variant hover:bg-surface-container'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  {askedIds.has(spotlightText.studentId) ? '已追問' : '標記已問'}
                </button>
                {!readOnly && onAwardPoints && (
                  <div className="flex items-center gap-1.5 pl-1">
                    <span className="text-xs text-primary font-medium">順手加分：</span>
                    {SINGLE_AWARD_OPTIONS.map((pts) => (
                      <button
                        key={pts}
                        type="button"
                        disabled={awardBusyKey !== null}
                        onClick={() =>
                          void handleSingleAward(
                            `text:${spotlightText.studentId}`,
                            {
                              studentId: spotlightText.studentId,
                              studentName: spotlightText.studentName,
                            },
                            pts,
                            '簡答分享回答加分'
                          )
                        }
                        className="rounded-full bg-primary hover:bg-primary-container text-white px-3 py-1 text-xs font-semibold transition disabled:opacity-40"
                      >
                        {awardBusyKey === `single:${spotlightText.studentId}:${pts}`
                          ? '…'
                          : `+${pts} 分`}
                      </button>
                    ))}
                    {awardNotice?.groupKey === `text:${spotlightText.studentId}` && (
                      <span className="text-xs font-semibold text-primary">
                        {awardNotice.text}
                      </span>
                    )}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSpotlightText(null)}
                className="p-2 rounded-full hover:bg-surface-container text-on-surface-variant"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            <p className="font-headline text-3xl sm:text-4xl leading-relaxed text-on-surface whitespace-pre-wrap break-words">
              {spotlightText.text}
            </p>
          </div>
        </div>
      )}

      {/* Spotlight Drawing */}
      {spotlightDrawing && (
        <div
          data-overlay-interactive="true"
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-on-surface/45 backdrop-blur-xs p-8"
          onClick={() => setSpotlightDrawingId(null)}
          onMouseEnter={() => onHoverChange(true)}
          onMouseLeave={() => onHoverChange(false)}
        >
          <div
            className="max-w-[min(94vw,145vh)] w-full rounded-3xl bg-surface-lowest border border-outline-variant/70 p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-primary/10 text-primary px-4 py-1 text-sm font-semibold">
                  {spotlightDrawing.studentName} 的標註
                </span>
                <button
                  type="button"
                  onClick={() => toggleAsked(spotlightDrawing.studentId)}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium border transition ${
                    askedIds.has(spotlightDrawing.studentId)
                      ? 'bg-primary/12 border-primary/35 text-primary font-semibold'
                      : 'bg-surface-lowest border-outline-variant/70 text-on-surface-variant hover:bg-surface-container'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  {askedIds.has(spotlightDrawing.studentId) ? '已追問' : '標記已問'}
                </button>
                {!readOnly && onAwardPoints && (
                  <div className="flex items-center gap-1.5 pl-1">
                    <span className="text-xs text-primary font-medium">順手加分：</span>
                    {SINGLE_AWARD_OPTIONS.map((pts) => (
                      <button
                        key={pts}
                        type="button"
                        disabled={awardBusyKey !== null}
                        onClick={() =>
                          void handleSingleAward(
                            `drawing:${spotlightDrawing.studentId}`,
                            {
                              studentId: spotlightDrawing.studentId,
                              studentName: spotlightDrawing.studentName,
                            },
                            pts,
                            '手繪標註分享加分'
                          )
                        }
                        className="rounded-full bg-primary hover:bg-primary-container text-white px-3 py-1 text-xs font-semibold transition disabled:opacity-40"
                      >
                        {awardBusyKey === `single:${spotlightDrawing.studentId}:${pts}`
                          ? '…'
                          : `+${pts} 分`}
                      </button>
                    ))}
                    {awardNotice?.groupKey === `drawing:${spotlightDrawing.studentId}` && (
                      <span className="text-xs font-semibold text-primary">
                        {awardNotice.text}
                      </span>
                    )}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSpotlightDrawingId(null)}
                className="p-2 rounded-full hover:bg-surface-container text-on-surface-variant"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="rounded-xl overflow-hidden border border-outline-variant/50">
              <DrawingArtwork drawing={spotlightDrawing} backgroundUrl={activeQuestion.screenshotDataUrl} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
