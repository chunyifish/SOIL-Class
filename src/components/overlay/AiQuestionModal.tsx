import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  CheckSquare,
  Cloud,
  GripVertical,
  Info,
  ListChecks,
  Loader2,
  MapPin,
  MessageSquare,
  PenTool,
  Play,
  Plus,
  RefreshCw,
  Scissors,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import {
  AiGeneratedQuestionDraft,
  AppSettings,
  DetectedQuestionMode,
  Question,
  QuestionType,
} from '../../shared/types';
import { useDraggable } from '../../hooks/useDraggable';

interface AiQuestionModalProps {
  visible: boolean;
  screenshotUrl: string | null;
  onResnip: () => void;
  onClose: () => void;
  onLaunched: () => void;
  onHoverChange: (hovering: boolean) => void;
  onDragStateChange?: (dragging: boolean) => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const TRUE_FALSE_LETTERS = ['O', 'X'];

interface TypeChoice {
  key: string;
  mode: DetectedQuestionMode;
  type: QuestionType;
  allowMultiple?: boolean;
  isTrueFalse?: boolean;
  label: string;
  shortLabel: string;
  desc: string;
  icon: React.ReactNode;
}

const TYPE_CHOICES: TypeChoice[] = [
  {
    key: 'true-false',
    mode: 'true_false',
    type: 'mcq',
    allowMultiple: false,
    isTrueFalse: true,
    label: '是非',
    shortLabel: '是非',
    desc: '固定 O / X 兩選項判斷對錯',
    icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />,
  },
  {
    key: 'mcq-single',
    mode: 'mcq_single',
    type: 'mcq',
    allowMultiple: false,
    label: '單選',
    shortLabel: '單選',
    desc: 'AI 辨識原題選項或看圖出題',
    icon: <ListChecks className="w-3.5 h-3.5 shrink-0" />,
  },
  {
    key: 'mcq-multi',
    mode: 'mcq_multi',
    type: 'mcq',
    allowMultiple: true,
    label: '多選',
    shortLabel: '多選',
    desc: '允許多個答案選項',
    icon: <CheckSquare className="w-3.5 h-3.5 shrink-0" />,
  },
  {
    key: 'pin',
    mode: 'pin',
    type: 'pin',
    label: '點圖',
    shortLabel: '點圖',
    desc: '全班點擊位置疊回原圖',
    icon: <MapPin className="w-3.5 h-3.5 shrink-0" />,
  },
  {
    key: 'drawing',
    mode: 'drawing',
    type: 'drawing',
    label: '手繪',
    shortLabel: '手繪',
    desc: '直接在截圖上圈選或標註',
    icon: <PenTool className="w-3.5 h-3.5 shrink-0" />,
  },
  {
    key: 'wordcloud',
    mode: 'wordcloud',
    type: 'wordcloud',
    label: '文字雲',
    shortLabel: '文字雲',
    desc: '收集全班關鍵字即時放大',
    icon: <Cloud className="w-3.5 h-3.5 shrink-0" />,
  },
  {
    key: 'short_answer',
    mode: 'short_answer',
    type: 'short_answer',
    label: '簡答',
    shortLabel: '簡答',
    desc: '文字卡片牆＋AI 歸納觀點',
    icon: <MessageSquare className="w-3.5 h-3.5 shrink-0" />,
  },
];

function getChoiceByMode(mode?: DetectedQuestionMode): TypeChoice | null {
  if (!mode) return null;
  return TYPE_CHOICES.find((c) => c.mode === mode) || null;
}

function getModeFromQuestion(q: Question): DetectedQuestionMode {
  if (q.type === 'mcq') {
    if (q.isTrueFalse) return 'true_false';
    return q.allowMultiple ? 'mcq_multi' : 'mcq_single';
  }
  return q.type;
}

interface FallbackNotice {
  reason: string;
  extractedPrompt?: string;
  suggestedModes: DetectedQuestionMode[];
}

export const AiQuestionModal: React.FC<AiQuestionModalProps> = ({
  visible,
  screenshotUrl,
  onResnip,
  onClose,
  onLaunched,
  onHoverChange,
  onDragStateChange,
}) => {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [selectedChoice, setSelectedChoice] = useState<TypeChoice | null>(null);
  const [useAi, setUseAi] = useState(true);
  const [showHintInput, setShowHintInput] = useState(false);
  const [customHint, setCustomHint] = useState('');
  const [autoDetecting, setAutoDetecting] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [fallbackNotice, setFallbackNotice] = useState<FallbackNotice | null>(null);
  const [draft, setDraft] = useState<AiGeneratedQuestionDraft | null>(null);
  const [editedQuestion, setEditedQuestion] = useState<Question | null>(null);

  const requestSeqRef = useRef(0);
  const savedMcqOptionsRef = useRef<string[] | null>(null);
  const onLaunchedRef = useRef(onLaunched);
  const onCloseRef = useRef(onClose);
  onLaunchedRef.current = onLaunched;
  onCloseRef.current = onClose;

  const { dragHandleProps, transformStyle, isDragging, resetPosition } = useDraggable(
    visible,
    onDragStateChange
  );

  const hasDraft = Boolean(editedQuestion);
  useEffect(() => {
    resetPosition();
  }, [hasDraft, resetPosition]);

  const launchNow = useCallback(
    async (question: Question, targetScreenshot?: string) => {
      const img = targetScreenshot || screenshotUrl;
      if (!img) return;
      await window.soilAPI?.launchDirectQuestion(
        question,
        question.captureScreen || question.type === 'drawing' || question.type === 'pin'
          ? img
          : undefined
      );
      onLaunchedRef.current();
      onCloseRef.current();
    },
    [screenshotUrl]
  );

  const runAutoDetect = useCallback(
    async (targetScreenshot: string, currentSettings: AppSettings, hint?: string) => {
      const seq = ++requestSeqRef.current;
      setAutoDetecting(true);
      setLoading(false);
      setErrorMsg('');
      setFallbackNotice(null);
      setDraft(null);
      setEditedQuestion(null);

      try {
        const res = await window.soilAPI?.autoDetectAiQuestionFromImage({
          imageDataUrl: targetScreenshot,
          customHint: hint?.trim() || undefined,
        });
        if (seq !== requestSeqRef.current || !res) return;

        if (res.status === 'ready' && res.draft) {
          const matchedChoice =
            getChoiceByMode(res.detectedMode) ||
            getChoiceByMode(getModeFromQuestion(res.draft.question));
          setSelectedChoice(matchedChoice);

          if (
            res.draft.question.type === 'mcq' &&
            !res.draft.question.isTrueFalse &&
            res.draft.question.options?.length
          ) {
            savedMcqOptionsRef.current = [...res.draft.question.options];
          }

          // 1) 偵測到「僅有題型標章、無書面問句」時一律依講者口頭提問直接送出；
          // 2) 有完整書面原題時依 autoSendAfterAi 開關決定是否直接送出。
          if (currentSettings.autoSendAfterAi || res.autoSendImmediately) {
            await launchNow(res.draft.question, targetScreenshot);
            return;
          }

          setDraft(res.draft);
          setEditedQuestion(res.draft.question);
        } else {
          // 資訊不足：強制退回老師人工判讀，不硬猜、不自動送出
          setFallbackNotice({
            reason: res.reason || '畫面資訊不足，請由您選擇互動題型',
            extractedPrompt: res.extractedPrompt,
            suggestedModes: res.suggestedModes || [],
          });
        }
      } catch (err) {
        if (seq !== requestSeqRef.current) return;
        const raw = err instanceof Error ? err.message : String(err);
        setErrorMsg(raw.replace(/^Error invoking remote method '[^']+':\s*/i, ''));
      } finally {
        if (seq === requestSeqRef.current) {
          setAutoDetecting(false);
        }
      }
    },
    [launchNow]
  );

  const runAutoDetectRef = useRef(runAutoDetect);
  runAutoDetectRef.current = runAutoDetect;

  useEffect(() => {
    const initSeq = ++requestSeqRef.current;
    savedMcqOptionsRef.current = null;
    setSelectedChoice(null);
    setShowHintInput(false);
    setCustomHint('');
    setAutoDetecting(false);
    setLoading(false);
    setErrorMsg('');
    setFallbackNotice(null);
    setDraft(null);
    setEditedQuestion(null);

    if (!visible || !screenshotUrl) return;

    window.soilAPI?.getSettings().then((s) => {
      if (initSeq !== requestSeqRef.current) return;
      setSettings(s);
      const hasKey = Boolean(s.geminiApiKey);
      setUseAi(hasKey);

      if (hasKey && s.autoDetectSlideQuestion !== false) {
        runAutoDetectRef.current(screenshotUrl, s);
      }
    });
  }, [visible, screenshotUrl]);

  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        requestSeqRef.current += 1;
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible]);

  if (!visible || !screenshotUrl) return null;

  const hasApiKey = Boolean(settings?.geminiApiKey);
  const autoSend = Boolean(settings?.autoSendAfterAi);
  const autoDetectEnabled = settings?.autoDetectSlideQuestion !== false;
  const fastDetectEnabled = settings?.fastAutoDetectModel !== false;

  const handleCancelToManual = () => {
    requestSeqRef.current += 1;
    setAutoDetecting(false);
    setLoading(false);
  };

  /** 免 AI 直接發送（若先前自動判讀已擷取到原提問句，直接沿用原題幹免重打！） */
  const handleDirectWithoutAi = async (choice: TypeChoice) => {
    const id = `q-${Date.now().toString(36)}`;
    const extracted = fallbackNotice?.extractedPrompt?.trim();
    let q: Question;
    if (choice.type === 'mcq' && choice.isTrueFalse) {
      q = {
        id,
        type: 'mcq',
        title: extracted || '請看上方截圖判斷是或否',
        options: ['是（正確）', '否（錯誤）'],
        isTrueFalse: true,
        allowMultiple: false,
        correctIndices: [],
        captureScreen: true,
        durationSeconds: 30,
      };
    } else if (choice.type === 'mcq') {
      q = {
        id,
        type: 'mcq',
        title: extracted || '請看上方截圖選出你的答案',
        options: ['A', 'B', 'C', 'D'],
        allowMultiple: Boolean(choice.allowMultiple),
        correctIndices: [],
        captureScreen: true,
        durationSeconds: 45,
      };
    } else if (choice.type === 'pin') {
      q = {
        id,
        type: 'pin',
        title: extracted || '請在圖片上點出你的答案位置',
        captureScreen: true,
        durationSeconds: 60,
      };
    } else if (choice.type === 'drawing') {
      q = {
        id,
        type: 'drawing',
        title: extracted || '請在圖片上圈選或手繪標註重點',
        captureScreen: true,
        durationSeconds: 90,
      };
    } else if (choice.type === 'wordcloud') {
      q = {
        id,
        type: 'wordcloud',
        title: extracted || '請針對畫面輸入 1–2 個關鍵字',
        captureScreen: true,
        durationSeconds: 60,
      };
    } else {
      q = {
        id,
        type: 'short_answer',
        title: extracted || '請針對畫面寫下你的回答或想法',
        captureScreen: true,
        durationSeconds: 90,
      };
    }
    await launchNow(q);
  };

  /** 點選指定題型：依目前模式走 Gemini AI 辨識／擬題，或直接免 AI 發送 */
  const handlePickType = async (choice: TypeChoice) => {
    setSelectedChoice(choice);
    setErrorMsg('');

    if (!useAi) {
      await handleDirectWithoutAi(choice);
      return;
    }

    if (!hasApiKey) {
      if (choice.type === 'pin' || choice.type === 'drawing') {
        await handleDirectWithoutAi(choice);
        return;
      }
      setErrorMsg('尚未設定 Gemini API Key，可先切換「直接發送」，或點右側設定金鑰。');
      return;
    }

    const seq = ++requestSeqRef.current;
    setLoading(true);
    setAutoDetecting(false);

    const extracted = fallbackNotice?.extractedPrompt?.trim();
    const effectiveHint =
      customHint.trim() ||
      (extracted ? `畫面已有原提問句「${extracted}」，請優先保留原意整理` : undefined);

    try {
      const res = await window.soilAPI?.generateAiQuestionFromImage({
        imageDataUrl: screenshotUrl,
        targetType: choice.type,
        allowMultiple: choice.allowMultiple,
        isTrueFalse: choice.isTrueFalse,
        customHint: effectiveHint,
      });
      if (seq !== requestSeqRef.current || !res) return;

      if (
        res.question.type === 'mcq' &&
        !res.question.isTrueFalse &&
        res.question.options?.length
      ) {
        savedMcqOptionsRef.current = [...res.question.options];
      }

      if (autoSend && res.detectedFromSlide) {
        await launchNow(res.question);
        return;
      }
      setDraft(res);
      setEditedQuestion(res.question);
    } catch (err) {
      if (seq !== requestSeqRef.current) return;
      const raw = err instanceof Error ? err.message : String(err);
      setErrorMsg(raw.replace(/^Error invoking remote method '[^']+':\s*/i, ''));
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  };

  /** 審題小卡內一鍵切換題型（免重截、即時轉換） */
  const handleSwitchDraftMode = (targetChoice: TypeChoice) => {
    if (!editedQuestion) return;
    const currentMode = getModeFromQuestion(editedQuestion);
    if (currentMode === targetChoice.mode) return;

    if (
      editedQuestion.type === 'mcq' &&
      !editedQuestion.isTrueFalse &&
      editedQuestion.options &&
      editedQuestion.options.length >= 2
    ) {
      savedMcqOptionsRef.current = [...editedQuestion.options];
    }

    setSelectedChoice(targetChoice);

    if (targetChoice.mode === 'true_false') {
      setEditedQuestion({
        ...editedQuestion,
        type: 'mcq',
        isTrueFalse: true,
        allowMultiple: false,
        options: ['是（正確）', '否（錯誤）'],
        correctIndices: [0],
        durationSeconds: 30,
      });
    } else if (targetChoice.mode === 'mcq_single' || targetChoice.mode === 'mcq_multi') {
      const restoredOptions =
        savedMcqOptionsRef.current && savedMcqOptionsRef.current.length >= 2
          ? [...savedMcqOptionsRef.current]
          : ['選項 A', '選項 B', '選項 C', '選項 D'];
      const validCorrect = (editedQuestion.correctIndices || []).filter(
        (idx) => idx >= 0 && idx < restoredOptions.length
      );
      setEditedQuestion({
        ...editedQuestion,
        type: 'mcq',
        isTrueFalse: false,
        allowMultiple: targetChoice.mode === 'mcq_multi',
        options: restoredOptions,
        correctIndices:
          targetChoice.mode === 'mcq_multi'
            ? validCorrect.length > 0
              ? validCorrect
              : [0]
            : [validCorrect[0] ?? 0],
        durationSeconds: 45,
      });
    } else {
      setEditedQuestion({
        id: editedQuestion.id,
        type: targetChoice.type,
        title: editedQuestion.title,
        captureScreen: true,
        durationSeconds: targetChoice.type === 'wordcloud' ? 60 : 90,
        explanation: editedQuestion.explanation,
      });
    }
  };

  /* 狀態三：右下角精簡審題小卡（無遮罩，不擋中央投影片，可自由拖曳與一鍵改題型） */
  if (!loading && !autoDetecting && editedQuestion) {
    const activeMode = getModeFromQuestion(editedQuestion);
    const activeChoice = getChoiceByMode(activeMode);

    return (
      <div
        data-overlay-interactive="true"
        data-draggable-root="true"
        style={transformStyle}
        onMouseEnter={() => onHoverChange(true)}
        onMouseLeave={() => onHoverChange(false)}
        className={`pointer-events-auto fixed bottom-20 right-5 z-40 w-[430px] max-w-[92vw] max-h-[76vh] flex flex-col rounded-2xl bg-surface-lowest/98 text-on-surface border border-outline-variant/80 shadow-2xl backdrop-blur-xl overflow-hidden ${
          isDragging ? 'ring-2 ring-primary/40' : ''
        }`}
      >
        {/* Header — Drag Handle */}
        <div
          {...dragHandleProps}
          className="px-4 py-3 bg-surface border-b border-outline-variant/50 flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing select-none"
          title="按住標題列可自由拖曳移動"
        >
          <div className="flex items-center gap-2 min-w-0">
            <GripVertical className="w-3.5 h-3.5 text-outline shrink-0" />
            <img
              src={screenshotUrl}
              alt="已擷取畫面"
              draggable={false}
              className="w-10 h-7 rounded object-cover bg-white border border-outline-variant/60 shrink-0 pointer-events-none"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="font-headline text-sm font-bold text-on-surface truncate">
                  確認題目並送出
                </h2>
                {activeChoice && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold shrink-0 ${
                      draft?.detectedFromSlide
                        ? 'bg-primary/12 text-primary'
                        : 'bg-secondary-container text-on-secondary-container'
                    }`}
                  >
                    {draft?.detectedFromSlide ? '原題辨識' : 'AI 擬題'} · {activeChoice.label}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-on-surface-variant truncate">
                {draft?.detectedFromSlide
                  ? '已依畫面原題與題型整理，確認即可送出'
                  : '可微調題目、選項或於下方直接改題型'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onResnip}
              className="p-1.5 rounded-full hover:bg-surface-container text-on-surface-variant"
              title="重新框選截圖"
            >
              <Scissors className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                requestSeqRef.current += 1;
                onClose();
              }}
              className="p-1.5 rounded-full hover:bg-surface-container text-on-surface-variant"
              title="取消 (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
          {/* 一鍵切換題型逃生口 */}
          <div>
            <div className="text-[11px] font-medium text-on-surface-variant mb-1.5">
              互動題型（可一鍵切換）
            </div>
            <div className="flex flex-wrap gap-1">
              {TYPE_CHOICES.map((c) => {
                const isActive = c.mode === activeMode;
                return (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => handleSwitchDraftMode(c)}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition border ${
                      isActive
                        ? 'bg-primary text-white border-primary'
                        : 'bg-surface-low/80 hover:bg-surface-container text-on-surface-variant border-outline-variant/60'
                    }`}
                  >
                    {c.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-on-surface-variant mb-1">
              題目標題（可直接修改）
            </label>
            <textarea
              rows={2}
              value={editedQuestion.title}
              onChange={(e) => setEditedQuestion({ ...editedQuestion, title: e.target.value })}
              className="w-full rounded-xl bg-surface-low/70 border border-outline-variant/70 focus:bg-surface-lowest focus:border-primary focus:outline-none px-3 py-2 text-sm font-medium text-on-surface resize-none"
            />
          </div>

          {editedQuestion.type === 'mcq' && editedQuestion.options && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-on-surface-variant">
                <span>
                  {editedQuestion.isTrueFalse
                    ? '是非題選項與正解（點右側可切換）'
                    : '選項與正解（點右側可切換）'}
                </span>
                {!editedQuestion.isTrueFalse && (
                  <label className="inline-flex items-center gap-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(editedQuestion.allowMultiple)}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        const cur = editedQuestion.correctIndices || [];
                        setEditedQuestion({
                          ...editedQuestion,
                          allowMultiple: checked,
                          correctIndices: checked ? cur : cur.slice(0, 1),
                        });
                      }}
                      className="accent-primary"
                    />
                    允許多選
                  </label>
                )}
              </div>
              {editedQuestion.options.map((opt, idx) => {
                const isCorrect = Boolean(editedQuestion.correctIndices?.includes(idx));
                return (
                  <div
                    key={idx}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border ${
                      isCorrect
                        ? 'border-primary bg-primary/[0.06]'
                        : 'border-outline-variant/60 bg-surface-low/50'
                    }`}
                  >
                    <span className="font-label text-xs font-bold text-primary w-4">
                      {editedQuestion.isTrueFalse
                        ? TRUE_FALSE_LETTERS[idx] || idx + 1
                        : OPTION_LETTERS[idx]}
                    </span>
                    <input
                      type="text"
                      value={opt}
                      onChange={(e) => {
                        const next = [...(editedQuestion.options || [])];
                        next[idx] = e.target.value;
                        setEditedQuestion({ ...editedQuestion, options: next });
                      }}
                      className="flex-1 bg-transparent border-0 text-xs text-on-surface focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const cur = editedQuestion.correctIndices || [];
                        const nextCorrect = isCorrect
                          ? cur.filter((i) => i !== idx)
                          : editedQuestion.allowMultiple
                          ? [...cur, idx]
                          : [idx];
                        setEditedQuestion({ ...editedQuestion, correctIndices: nextCorrect });
                      }}
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium shrink-0 ${
                        isCorrect
                          ? 'bg-primary text-white'
                          : 'bg-surface-container text-on-surface-variant'
                      }`}
                    >
                      正解
                    </button>
                    {!editedQuestion.isTrueFalse && (editedQuestion.options?.length || 0) > 2 && (
                      <button
                        type="button"
                        onClick={() => {
                          const nextOpts = (editedQuestion.options || []).filter((_, i) => i !== idx);
                          const nextCorrect = (editedQuestion.correctIndices || [])
                            .filter((c) => c !== idx)
                            .map((c) => (c > idx ? c - 1 : c));
                          setEditedQuestion({
                            ...editedQuestion,
                            options: nextOpts,
                            correctIndices: nextCorrect,
                          });
                        }}
                        className="p-0.5 rounded-full hover:bg-surface-container text-outline hover:text-on-surface shrink-0"
                        title="刪除此選項"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}

              {!editedQuestion.isTrueFalse && editedQuestion.options.length < 6 && (
                <button
                  type="button"
                  onClick={() => {
                    const nextOpts = [
                      ...(editedQuestion.options || []),
                      `選項 ${OPTION_LETTERS[editedQuestion.options?.length || 0] || ''}`,
                    ];
                    setEditedQuestion({ ...editedQuestion, options: nextOpts });
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline pt-0.5"
                >
                  <Plus className="w-3 h-3" />
                  新增選項
                </button>
              )}
            </div>
          )}

          {draft?.explanation && (
            <div className="rounded-xl bg-secondary-container/40 border border-secondary/20 px-3 py-2 text-[11px] text-on-surface leading-relaxed">
              <span className="font-semibold text-primary">老師講解參考：</span>
              {draft.explanation}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 bg-surface border-t border-outline-variant/50 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setDraft(null);
                setEditedQuestion(null);
              }}
              className="rounded-full px-2.5 py-1.5 text-xs font-medium text-on-surface-variant hover:bg-surface-container transition"
            >
              ← 重選
            </button>
            {activeChoice && hasApiKey && (
              <button
                type="button"
                onClick={() => handlePickType(activeChoice)}
                className="inline-flex items-center gap-1 rounded-full bg-surface-container hover:bg-surface-high text-on-surface-variant px-2.5 py-1.5 text-xs font-medium transition"
                title={`請 Gemini 依「${activeChoice.label}」重新整理題目`}
              >
                <RefreshCw className="w-3 h-3" />
                AI 重整
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => launchNow(editedQuestion)}
            className="inline-flex items-center gap-1.5 rounded-full bg-primary hover:bg-primary-container text-white px-4 py-1.5 text-xs font-semibold transition"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            馬上送出互動
          </button>
        </div>
      </div>
    );
  }

  /* 狀態一 & 二：無遮罩底部「AI 自動判讀中」或「人工選題膠囊列」（全程 100% 不遮住中央投影片！） */
  return (
    <div className="fixed bottom-20 inset-x-0 z-40 flex flex-col items-center gap-2 px-4 pointer-events-none">
      <div
        data-overlay-interactive="true"
        data-draggable-root="true"
        style={transformStyle}
        onMouseEnter={() => onHoverChange(true)}
        onMouseLeave={() => onHoverChange(false)}
        className="pointer-events-auto flex flex-col items-center gap-2 max-w-full"
      >
        {/* 錯誤提示小條（非阻擋） */}
        {errorMsg && !loading && !autoDetecting && (
          <div className="max-w-xl rounded-2xl bg-[#ffdad6]/95 border border-[#ba1a1a]/25 px-4 py-2.5 shadow-xl backdrop-blur-xl flex flex-wrap items-center justify-between gap-2 text-xs text-[#93000a]">
            <span className="font-medium break-words flex-1 min-w-[200px]">{errorMsg}</span>
            <div className="flex items-center gap-1.5 shrink-0">
              {selectedChoice && (
                <button
                  type="button"
                  onClick={() => handleDirectWithoutAi(selectedChoice)}
                  className="rounded-full bg-primary text-white px-3 py-1 text-[11px] font-medium whitespace-nowrap"
                >
                  免 AI 直接發送{selectedChoice.label}
                </button>
              )}
              <button
                type="button"
                onClick={() => window.soilAPI?.openDashboard()}
                className="inline-flex items-center gap-1 rounded-full bg-surface-lowest border border-outline-variant px-2.5 py-1 text-[11px] font-medium text-on-surface whitespace-nowrap"
              >
                <Settings className="w-3 h-3" />
                設定金鑰
              </button>
              <button
                type="button"
                onClick={() => setErrorMsg('')}
                className="p-1 rounded-full hover:bg-black/5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* 資訊不足退回人工判讀的輕量提示（非阻擋） */}
        {fallbackNotice && !loading && !autoDetecting && !errorMsg && (
          <div className="max-w-2xl rounded-2xl bg-surface-lowest/96 border border-primary/30 px-4 py-2 shadow-xl backdrop-blur-xl flex items-center gap-2.5 text-xs text-on-surface">
            <Info className="w-4 h-4 text-primary shrink-0" />
            <div className="min-w-0 flex-1">
              <span className="font-semibold text-primary">交由您手動選擇題型：</span>
              <span className="text-on-surface-variant">{fallbackNotice.reason}</span>
              {fallbackNotice.extractedPrompt && (
                <div className="text-[11px] text-on-surface mt-0.5 truncate">
                  已擷取畫面提問：「{fallbackNotice.extractedPrompt}」（點「直接發送」可立即沿用）
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setFallbackNotice(null)}
              className="p-1 rounded-full hover:bg-surface-container text-outline shrink-0"
              title="隱藏提示"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* 選填補充指令與自動判讀／自動送出微調列（僅點展開鈕才顯示） */}
        {showHintInput && !loading && !autoDetecting && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-surface-lowest/96 border border-outline-variant/70 px-4 py-2 shadow-xl backdrop-blur-xl">
            <input
              type="text"
              value={customHint}
              onChange={(e) => setCustomHint(e.target.value)}
              placeholder="選填補充指令（例如：考圖表趨勢、出給大學生）"
              className="w-60 sm:w-64 bg-transparent text-xs text-on-surface focus:outline-none"
            />
            <div className="w-px h-3.5 bg-outline-variant/60 shrink-0" />
            <label className="inline-flex items-center gap-1.5 text-[11px] text-on-surface-variant cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={autoDetectEnabled}
                onChange={async (e) => {
                  const next = await window.soilAPI?.saveSettings({
                    autoDetectSlideQuestion: e.target.checked,
                  });
                  if (next) setSettings(next);
                }}
                className="accent-primary"
              />
              截圖優先自動判讀原題
            </label>
            <label className="inline-flex items-center gap-1.5 text-[11px] text-on-surface-variant cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={fastDetectEnabled}
                onChange={async (e) => {
                  const next = await window.soilAPI?.saveSettings({
                    fastAutoDetectModel: e.target.checked,
                  });
                  if (next) setSettings(next);
                }}
                className="accent-primary"
              />
              極速原題判讀
            </label>
            <label className="inline-flex items-center gap-1.5 text-[11px] text-on-surface-variant cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={autoSend}
                onChange={async (e) => {
                  const next = await window.soilAPI?.saveSettings({
                    autoSendAfterAi: e.target.checked,
                  });
                  if (next) setSettings(next);
                }}
                className="accent-primary"
              />
              確認原題直接送出
            </label>
          </div>
        )}

        {/* AI 處理中精簡狀態膠囊（自動判讀原題 或 依選定題型整理） */}
        {autoDetecting || loading ? (
          <div
            {...dragHandleProps}
            className="flex items-center gap-2.5 whitespace-nowrap rounded-full bg-surface-lowest/96 text-on-surface border border-primary/35 pl-3 pr-2.5 py-2 shadow-2xl backdrop-blur-xl cursor-grab active:cursor-grabbing select-none"
          >
            <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" />
            <span className="text-xs font-semibold text-primary">
              {autoDetecting
                ? fastDetectEnabled
                  ? 'Gemini 極速判讀畫面原題中...'
                  : 'Gemini 正在判讀畫面原題與題型...'
                : `Gemini 正在整理「${selectedChoice?.label}」...`}
            </span>
            <span className="text-[11px] text-outline">
              {autoDetecting
                ? '資訊不足將自動交由您選擇'
                : autoSend
                ? '原題確認後直接送出'
                : '完成後於右下角預覽'}
            </span>
            <button
              type="button"
              onClick={handleCancelToManual}
              className="rounded-full bg-surface-container hover:bg-surface-high text-on-surface-variant px-2.5 py-0.5 text-[11px] font-medium transition"
              title="不等 AI，立即切換手動選題列"
            >
              手動選題
            </button>
            <button
              type="button"
              onClick={() => {
                requestSeqRef.current += 1;
                onClose();
              }}
              className="p-1 rounded-full hover:bg-surface-container text-outline hover:text-on-surface"
              title="取消 (Esc)"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          /* 主單行橫向選題膠囊列 */
          <div
            {...dragHandleProps}
            className={`flex items-center gap-1 whitespace-nowrap rounded-full bg-surface-lowest/97 text-on-surface border border-primary/35 pl-2.5 pr-2.5 py-1.5 shadow-2xl backdrop-blur-xl select-none ${
              isDragging ? 'ring-2 ring-primary/40 cursor-grabbing' : 'cursor-grab'
            }`}
            title="按住空白處可自由拖曳選題列"
          >
            <GripVertical className="w-3.5 h-3.5 text-outline shrink-0" />

            {/* 截圖小縮圖（點一下可重新框選） */}
            <button
              type="button"
              onClick={onResnip}
              className="relative group w-11 h-7 rounded-lg overflow-hidden border border-outline-variant/70 bg-white shrink-0 mr-0.5"
              title="已擷取畫面（點擊可重新框選截圖）"
            >
              <img
                src={screenshotUrl}
                alt="已擷取畫面"
                draggable={false}
                className="w-full h-full object-cover pointer-events-none"
              />
              <span className="absolute inset-0 bg-on-surface/45 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition">
                <Scissors className="w-3 h-3" />
              </span>
            </button>

            {/* 一鍵重新 AI 自動判讀（僅於已設金鑰時顯示） */}
            {hasApiKey && settings && (
              <button
                type="button"
                onClick={() => runAutoDetect(screenshotUrl, settings, customHint)}
                className="inline-flex items-center gap-1 shrink-0 whitespace-nowrap rounded-full bg-primary/10 hover:bg-primary hover:text-white text-primary border border-primary/35 px-2.5 py-1.5 text-xs font-semibold transition"
                title="由 Gemini 自動判讀畫面原題與題型（資訊不足時退回手動選擇）"
              >
                <Wand2 className="w-3.5 h-3.5 shrink-0" />
                <span>AI 判讀</span>
              </button>
            )}

            {/* 七大互動題型單行按鈕（AI 退回時會輕量高亮推薦題型） */}
            {TYPE_CHOICES.map((c) => {
              const isSuggested = Boolean(fallbackNotice?.suggestedModes.includes(c.mode));
              return (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => handlePickType(c)}
                  className={`inline-flex items-center gap-1 shrink-0 whitespace-nowrap rounded-full border px-2.5 py-1.5 text-xs font-semibold transition ${
                    isSuggested
                      ? 'bg-primary/[0.08] hover:bg-primary hover:text-white text-primary border-primary/60 hover:border-primary'
                      : 'bg-surface-low hover:bg-primary hover:text-white text-on-surface border-outline-variant/60 hover:border-primary'
                  }`}
                  title={`${useAi ? '使用 AI 協助建立' : '免 AI 直接發送'}${c.label}${
                    isSuggested ? '（AI 推薦）' : ''
                  }：${c.desc}`}
                >
                  {c.icon}
                  <span>{c.label}</span>
                  {isSuggested && (
                    <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                  )}
                </button>
              );
            })}

            <div className="w-px h-4 bg-outline-variant/60 mx-0.5 shrink-0" />

            {/* AI 出題 / 免 AI 直接發送 快速切換 */}
            <button
              type="button"
              onClick={() => setUseAi((v) => !v)}
              className={`inline-flex items-center gap-1 shrink-0 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11px] font-semibold transition ${
                useAi
                  ? 'bg-secondary-container text-on-secondary-container'
                  : 'bg-surface-container text-on-surface-variant'
              }`}
              title={
                useAi
                  ? '目前為「AI 協助出題」模式；點擊可切換為「免 AI 直接發送截圖」'
                  : '目前為「免 AI 直接發送截圖」模式；點擊可切換回「AI 協助出題」'
              }
            >
              {useAi ? (
                <>
                  <Sparkles className="w-3 h-3 shrink-0" />
                  <span>AI 協助</span>
                </>
              ) : (
                <>
                  <Zap className="w-3 h-3 shrink-0" />
                  <span>直接發送</span>
                </>
              )}
            </button>

            {/* 展開補充指令／自動判讀與送出微調 */}
            <button
              type="button"
              onClick={() => setShowHintInput((v) => !v)}
              className={`p-1.5 shrink-0 rounded-full transition ${
                showHintInput || customHint
                  ? 'bg-primary/12 text-primary'
                  : 'hover:bg-surface-container text-on-surface-variant'
              }`}
              title="補充 AI 指令／切換自動判讀與送出"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                requestSeqRef.current += 1;
                onClose();
              }}
              className="p-1.5 shrink-0 rounded-full hover:bg-surface-container text-outline hover:text-on-surface"
              title="關閉選題列 (Esc)"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
