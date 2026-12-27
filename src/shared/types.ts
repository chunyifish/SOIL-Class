export type QuestionType = 'mcq' | 'wordcloud' | 'short_answer' | 'pin' | 'drawing';

export interface Question {
  id: string;
  type: QuestionType;
  title: string;
  /** 用於單選／多選／是非題，例如 ['A', 'B', 'C', 'D'] 或 ['是（正確）', '否（錯誤）'] */
  options?: string[];
  /** 是否為是非題（僅 mcq 有效，顯示 O / X 與固定兩選項） */
  isTrueFalse?: boolean;
  /** 是否允許複選（僅 mcq 有效） */
  allowMultiple?: boolean;
  /** 正確答案索引陣列（僅 mcq 有效，例如 [1] 代表 B） */
  correctIndices?: number[];
  /** 派題時是否附帶截圖傳給學生 */
  captureScreen?: boolean;
  /** 建議作答秒數 */
  durationSeconds?: number;
  /** AI 辨識／出題時附帶的正解簡短解析，供老師講評參考 */
  explanation?: string;
}

export interface StudentParticipant {
  id: string;
  name: string;
  connected: boolean;
  joinedAt: string;
  /** 是否停留於課堂頁面（切分頁／鎖屏為 false；僅影響即時線上人數顯示，不加減分） */
  focused?: boolean;
  /** 是否被老師靜音發彈幕 */
  muted?: boolean;
  lastSeenAt?: string;
}

export type StudentBadgeKey = 'perfect' | 'quick' | 'accurate' | 'vocal';

export interface StudentBadge {
  key: StudentBadgeKey;
  icon: string;
  label: string;
  detail: string;
}

export interface StudentScoreSummary {
  studentId: string;
  studentName: string;
  totalScore: number;
  autoScore: number;
  badgeScore: number;
  bonusScore: number;
  rank: number;
  classSize: number;
  badges: StudentBadge[];
  answeredCount: number;
  correctCount: number;
  gradedCount: number;
  quickCount: number;
  danmakuCount: number;
}

export interface DanmakuMessage {
  id: string;
  studentId: string;
  studentName: string;
  content: string;
  anonymous: boolean;
  createdAt: string;
}

export interface BatchAwardResult {
  confirmed: number;
  unsent: number;
}

export interface TeacherPointEntry {
  id: string;
  studentId: string;
  studentName: string;
  points: number;
  reason: string;
  createdAt: string;
}

export interface PendingCloudSession {
  id: string;
  title: string;
  code: string;
  createdAt: string;
  endedAt: string | null;
  participantCount: number;
  questionCount: number;
  answerCount: number;
  messageCount: number;
}

export interface ExportedQuestionRecord {
  id: string;
  order: number;
  question: Question;
  startedAt: string;
  screenshotUrl?: string;
  screenshotPath?: string;
  /** 下載後內嵌的 Data URL（由主行程填入） */
  screenshotDataUrl?: string;
  rounds: Array<{
    roundNumber: number;
    responses: Array<{
      id: string;
      studentId: string;
      studentName: string;
      submittedAt: string;
      selectedIndices?: number[];
      text?: string;
      x?: number;
      y?: number;
      imageUrl?: string;
      imagePath?: string;
      imageDataUrl?: string;
      inkOnly?: boolean;
    }>;
  }>;
}

export interface ExportedSessionPayload {
  session: {
    id: string;
    title: string;
    code: string;
    roster: string[];
    createdAt: string;
    endedAt: string | null;
  };
  participants: StudentParticipant[];
  questions: ExportedQuestionRecord[];
  messages: DanmakuMessage[];
  teacherPoints: TeacherPointEntry[];
  standings: StudentScoreSummary[];
  /** 選填：本堂課透過背景逐字稿或即時翻譯字幕記錄的教學歷程 */
  transcripts?: TranscriptSegment[];
}

export interface ExportSessionResult {
  ok: boolean;
  folderPath?: string;
  xlsxPath?: string;
  htmlPath?: string;
  transcriptPath?: string;
  transcriptCount?: number;
  purgedCloud?: boolean;
  error?: string;
  warning?: string;
}

export interface McqResponse {
  studentId: string;
  studentName: string;
  selectedIndices: number[];
  submittedAt: string;
}

export interface TextResponse {
  id: string;
  studentId: string;
  studentName: string;
  text: string;
  submittedAt: string;
}

export interface PinResponse {
  studentId: string;
  studentName: string;
  /** 正規化座標 0..1 */
  x: number;
  y: number;
  submittedAt: string;
}

export const DRAWING_CANVAS_WIDTH = 960;
export const DRAWING_CANVAS_HEIGHT = 540;
export const DRAWING_MAX_BYTES = 512 * 1024;

export interface DrawingResponse {
  studentId: string;
  studentName: string;
  /** 本機圖片網址。新版作品是透明筆跡，舊版是完整合成圖。 */
  imageDataUrl: string;
  inkOnly?: boolean;
  submittedAt: string;
}

export type SessionQuestionStatus = 'idle' | 'collecting' | 'closed';

export interface PreviousRoundSummary {
  roundNumber: number;
  totalResponses: number;
  mcqOptionCounts?: number[];
}

export interface ActiveQuestionState {
  question: Question;
  status: SessionQuestionStatus;
  /** 派題截圖（JPEG data URL） */
  screenshotDataUrl?: string;
  startedAt: string;
  roundNumber: number;
  previousRound?: PreviousRoundSummary;
  showCorrectAnswer: boolean;
  mcqResponses: McqResponse[];
  textResponses: TextResponse[];
  pinResponses: PinResponse[];
  drawingResponses: DrawingResponse[];
}

export type TunnelStatus = 'idle' | 'starting' | 'ready' | 'error';

export interface ConnectionInfo {
  port: number;
  roomCode: string;
  lanUrl: string;
  publicUrl: string | null;
  /** 開課後背景自動產生的免註冊短網址（is.gd / tinyurl.com），失敗為 null 不影響原網址掃碼 */
  shortUrl?: string | null;
  shortUrlStatus?: 'idle' | 'creating' | 'ready' | 'error';
  tunnelStatus: TunnelStatus;
  tunnelError?: string;
  activeUrlMode: 'public' | 'lan';
}

export interface DisplayInfo {
  id: number;
  label: string;
  width: number;
  height: number;
  isPrimary: boolean;
}

export interface OverlaySafeInsets {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface SessionSnapshot {
  isRunning: boolean;
  sessionId?: string;
  courseName: string;
  roster: string[];
  participants: StudentParticipant[];
  activeQuestion: ActiveQuestionState | null;
  historyCount: number;
  connection: ConnectionInfo;
  danmakuEnabled?: boolean;
  danmakuAnonymous?: boolean;
  danmakuMessages?: DanmakuMessage[];
  leaderboard?: StudentScoreSummary[];
  teacherPoints?: TeacherPointEntry[];
  /** true 表示此 Supabase 專案仍為 v0.6 舊版後端，需執行「一鍵部署」升級才具備彈幕、計分與匯出能力 */
  needsBackendUpgrade?: boolean;
}

export const WORDCLOUD_MAX_SUBMISSIONS = 3;
export const ORAL_QUESTION_DEFAULT_TITLE = '請依講者提問作答';
export const DANMAKU_MAX_CHARS = 80;
export const DANMAKU_COOLDOWN_MS = 4000;

export interface StudentViewState {
  connected: boolean;
  courseName: string;
  roomCode: string;
  participantCount: number;
  activeQuestion: {
    question: Question;
    status: SessionQuestionStatus;
    roundNumber: number;
    screenshotDataUrl?: string;
    showCorrectAnswer: boolean;
  } | null;
  mySubmitted?: boolean;
  /** 本輪此學生已送出的文字內容（供文字雲重整後同步 3 次上限與防重複） */
  mySubmittedTexts?: string[];
  danmakuEnabled?: boolean;
  danmakuAnonymous?: boolean;
  myMuted?: boolean;
  myStanding?: StudentScoreSummary | null;
}

export type GeminiModelId = 'gemini-helium' | 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite';
export const DEFAULT_GEMINI_MODEL = 'gemini-helium';

export type CaptionLanguageCode = 'zh-Hant' | 'en' | 'ja' | 'vi' | 'th';

export type VoiceMode = 'off' | 'transcript' | 'caption';

export interface TranscriptSegment {
  id: string;
  startedAt: string;
  endedAt: string;
  source: 'silent_chunk' | 'live_caption';
  language: CaptionLanguageCode;
  /** 老師口述原語（靜默逐字稿為繁中整理稿；即時翻譯字幕優先記原語或譯文） */
  text: string;
  /** 若即時翻譯字幕為外語（非繁中），保留對應譯文對照 */
  translatedText?: string;
}

export interface TranscriptStatusSnapshot {
  mode: VoiceMode;
  segmentCount: number;
  pendingChunks: number;
  lastPreview?: string;
  error?: string;
}

export const CAPTION_LANGUAGES: ReadonlyArray<{ code: CaptionLanguageCode; label: string }> = [
  { code: 'zh-Hant', label: '繁體中文' },
  { code: 'en', label: '英文' },
  { code: 'ja', label: '日文' },
  { code: 'vi', label: '越南文' },
  { code: 'th', label: '泰文' },
];

export interface CaptionStartOptions {
  language: CaptionLanguageCode;
  terms?: string;
  fast?: boolean;
  polish?: boolean;
}

export interface TranscriptStartOptions {
  terms?: string;
}

export type CaptionUpdateEvent =
  | { type: 'connecting'; language: CaptionLanguageCode }
  | { type: 'ready'; language: CaptionLanguageCode }
  | { type: 'reconnecting'; language: CaptionLanguageCode }
  | { type: 'stopped' }
  | { type: 'error'; message: string; language?: CaptionLanguageCode }
  | { type: 'caption'; id?: number; text: string; end: boolean; language: CaptionLanguageCode }
  | { type: 'caption-preview'; text: string; language: CaptionLanguageCode }
  | { type: 'caption-polished'; id: number; original: string; text: string; language: CaptionLanguageCode }
  | { type: 'boundary' }
  | { type: 'speech-start' }
  | { type: 'clear' };

export type DetectedQuestionMode =
  | 'true_false'
  | 'mcq_single'
  | 'mcq_multi'
  | 'pin'
  | 'drawing'
  | 'wordcloud'
  | 'short_answer';

export interface AppSettings {
  geminiApiKey: string;
  geminiModel: GeminiModelId;
  /** 截圖後是否優先由 AI 自動判讀原題與題型（資訊不足時自動退回老師人工選擇） */
  autoDetectSlideQuestion: boolean;
  /** 原題自動判讀時是否優先使用極速模型（gemini-3.5-flash-lite + minimal 思考）以壓低延遲 */
  fastAutoDetectModel: boolean;
  /** AI 辨識／出題完成後是否直接自動派發給學生（false = 先給老師預覽確認；資訊不足時一律停下由老師確認） */
  autoSendAfterAi: boolean;
  /** 簡答／文字雲收題後，是否自動於背景由 Gemini 依回答品質給予參考加分（免手動操作） */
  autoAiQualityScoring: boolean;
  /** 課堂預設名稱 */
  defaultClassName: string;
  /** 選填抽籤名單 */
  defaultRoster: string[];
  /** 即時螢幕字幕：預設目標語言 */
  captionLanguage: CaptionLanguageCode;
  /** 即時螢幕字幕：麥克風裝置 ID（空字串代表系統預設） */
  captionMicDeviceId: string;
  /** 即時螢幕字幕：課堂專有名詞與慣用譯法詞表 */
  captionTerms: string;
  /** 即時螢幕字幕：講華語時啟用中英快速字幕（暫稿／暫譯） */
  captionFastMode: boolean;
  /** 即時螢幕字幕：繁體中文輕度潤飾 */
  captionPolishZh: boolean;
  /** 開課時是否自動於背景啟動靜默逐字稿記錄（不顯示螢幕字幕，預設關閉） */
  autoStartTranscript: boolean;
}

export interface AiGeneratedQuestionDraft {
  question: Question;
  screenshotDataUrl: string;
  explanation: string;
  /** true 表示 AI 是從截圖中辨識出老師已寫好的題目；false 表示由 AI 依據畫面內容新出題 */
  detectedFromSlide: boolean;
}

export interface AiAutoDetectResult {
  /** ready = 畫面有講者安排好的明確題目與題型；needs_teacher = 資訊不足／純教材／多題／題型不明，交由老師人工判讀 */
  status: 'ready' | 'needs_teacher';
  /** 簡短說明判讀結果或退回原因 */
  reason: string;
  /** 當 status === 'ready' 時，直接對應整理好的題目草稿 */
  draft?: AiGeneratedQuestionDraft;
  /** 當 status === 'ready' 時，AI 判定的互動題型 */
  detectedMode?: DetectedQuestionMode;
  /** true 表示畫面貼有明確題型標章但無書面問句，依講者口頭提問直接送出 */
  autoSendImmediately?: boolean;
  /** 當 status === 'needs_teacher' 時，若畫面已有提問句但題型或選項不足，保留原句供老師快速沿用 */
  extractedPrompt?: string;
  /** 當 status === 'needs_teacher' 時，AI 推薦的 1–2 個互動題型 */
  suggestedModes?: DetectedQuestionMode[];
}

export interface AiSummaryResult {
  overview: string;
  keyThemes: Array<{
    theme: string;
    detail: string;
    countEstimate: string;
  }>;
  misconceptions: string[];
  teachingTip: string;
}

export interface SetupProject {
  ref: string;
  name: string;
  status: string;
}

export interface SetupResult {
  mode: 'new' | 'upgrade' | 'ready';
  key: string;
  error?: string;
}
