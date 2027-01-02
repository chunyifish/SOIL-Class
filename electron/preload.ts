import { contextBridge, ipcRenderer } from 'electron';
import {
  AiAutoDetectResult,
  AiGeneratedQuestionDraft,
  AiSummaryResult,
  AppSettings,
  BatchAwardResult,
  CaptionLanguageCode,
  CaptionStartOptions,
  CaptionUpdateEvent,
  DisplayInfo,
  ExportSessionResult,
  GeminiModelId,
  OverlaySafeInsets,
  PendingCloudSession,
  Question,
  QuestionType,
  SessionSnapshot,
  SetupProject,
  SetupResult,
  TranscriptStartOptions,
  TranscriptStatusSnapshot,
} from '../src/shared/types';

export type OverlayCommand =
  | 'snip-question'
  | 'toggle-draw'
  | 'stop-question'
  | 'toggle-timer'
  | 'toggle-picker'
  | 'toggle-qr'
  | 'toggle-danmaku'
  | 'toggle-leaderboard'
  | 'toggle-caption'
  | 'toggle-transcript';

export interface SoilAPI {
  openTokens: () => Promise<void>;
  listProjects: (token: string) => Promise<SetupProject[]>;
  deployClass: (token: string, ref: string, key: string) => Promise<SetupResult>;
  drawingKey: (action: 'load' | 'save' | 'clear', value?: string) => Promise<string>;
  getDisplays: () => Promise<DisplayInfo[]>;
  getSession: () => Promise<SessionSnapshot>;
  canResume: () => Promise<boolean>;
  startSession: (params: {
    resume?: boolean;
    profile: string;
    className: string;
    roster: string[];
    displayId: number;
  }) => Promise<SessionSnapshot>;
  stopSession: () => Promise<SessionSnapshot>;
  captureScreen: (displayId?: number) => Promise<string | null>;
  launchDirectQuestion: (
    question: Question,
    screenshotDataUrl?: string
  ) => Promise<SessionSnapshot>;
  rerunActiveQuestion: () => Promise<SessionSnapshot>;
  closeQuestion: () => Promise<SessionSnapshot>;
  reopenQuestion: () => Promise<SessionSnapshot>;
  clearActiveQuestion: () => Promise<SessionSnapshot>;
  toggleCorrectAnswer: () => Promise<SessionSnapshot>;
  setCorrectAnswer: (correctIndices: number[], show?: boolean) => Promise<SessionSnapshot>;
  toggleDanmaku: (opts: { enabled?: boolean; anonymous?: boolean }) => Promise<SessionSnapshot>;
  awardPoints: (studentId: string, points: number, reason?: string) => Promise<SessionSnapshot>;
  awardPointsBatch: (
    items: Array<{ studentId: string; points: number; reason: string }>
  ) => Promise<BatchAwardResult>;
  muteStudent: (studentId: string, muted: boolean) => Promise<SessionSnapshot>;
  listPendingSessions: (profile: string) => Promise<PendingCloudSession[]>;
  exportAndCleanupSession: (opts: {
    profile?: string;
    sessionId?: string;
    stopActive?: boolean;
    purgeAfterExport?: boolean;
    chooseFolder?: boolean;
  }) => Promise<ExportSessionResult>;
  purgeCloudSession: (
    profile: string,
    sessionId: string
  ) => Promise<{ purged: boolean; removedFiles: number }>;
  openLocalPath: (targetPath: string) => Promise<void>;
  setUrlMode: (mode: 'public' | 'lan') => Promise<SessionSnapshot>;
  restartTunnel: () => Promise<void>;
  setOverlayInteractive: (interactive: boolean) => void;
  getOverlaySafeInsets: () => Promise<OverlaySafeInsets>;
  onOverlaySafeInsets: (cb: (insets: OverlaySafeInsets) => void) => () => void;
  openDashboard: () => void;
  generateQrDataUrl: (text: string) => Promise<string>;
  getSettings: () => Promise<AppSettings>;
  saveSettings: (patch: Partial<AppSettings>) => Promise<AppSettings>;
  testGeminiConnection: (
    apiKey: string,
    model: GeminiModelId
  ) => Promise<{ ok: boolean; message: string }>;
  autoDetectAiQuestionFromImage: (params: {
    imageDataUrl: string;
    customHint?: string;
  }) => Promise<AiAutoDetectResult>;
  generateAiQuestionFromImage: (params: {
    imageDataUrl: string;
    targetType: QuestionType;
    allowMultiple?: boolean;
    isTrueFalse?: boolean;
    customHint?: string;
  }) => Promise<AiGeneratedQuestionDraft>;
  summarizeActiveShortAnswers: () => Promise<AiSummaryResult>;
  startLiveCaption: (opts: CaptionStartOptions) => Promise<{ ok: boolean; error?: string }>;
  startSilentTranscript: (opts?: TranscriptStartOptions) => Promise<{ ok: boolean; error?: string }>;
  changeCaptionLanguage: (language: CaptionLanguageCode) => Promise<{ ok: boolean; error?: string }>;
  sendCaptionAudio: (chunk: Uint8Array) => void;
  sendVoiceAudio: (chunk: Uint8Array) => void;
  stopLiveCaption: () => void;
  stopVoiceRecording: () => void;
  getTranscriptStatus: () => Promise<TranscriptStatusSnapshot>;
  onCaptionUpdate: (cb: (event: CaptionUpdateEvent) => void) => () => void;
  onTranscriptStatus: (cb: (status: TranscriptStatusSnapshot) => void) => () => void;
  onSessionUpdate: (cb: (snapshot: SessionSnapshot) => void) => () => void;
  onOverlayCommand: (cb: (cmd: OverlayCommand) => void) => () => void;
  onExportCompleted: (cb: (result: ExportSessionResult) => void) => () => void;
}

const api: SoilAPI = {
  openTokens: () => ipcRenderer.invoke('setup:tokens'),
  listProjects: token => ipcRenderer.invoke('setup:projects', token),
  deployClass: (token, ref, key) => ipcRenderer.invoke('setup:deploy', token, ref, key),
  getDisplays: () => ipcRenderer.invoke('displays:get'),
  drawingKey: (action, value) => ipcRenderer.invoke('drawing:key', action, value),
  getSession: () => ipcRenderer.invoke('session:get'),
  canResume: () => ipcRenderer.invoke('session:recoverable'),
  startSession: (params) => ipcRenderer.invoke('session:start', params),
  stopSession: () => ipcRenderer.invoke('session:stop'),
  captureScreen: (displayId) => ipcRenderer.invoke('screen:capture', displayId),
  launchDirectQuestion: (question, screenshotDataUrl) =>
    ipcRenderer.invoke('session:launchDirect', { question, screenshotDataUrl }),
  rerunActiveQuestion: () => ipcRenderer.invoke('session:rerunQuestion'),
  closeQuestion: () => ipcRenderer.invoke('session:closeQuestion'),
  reopenQuestion: () => ipcRenderer.invoke('session:reopenQuestion'),
  clearActiveQuestion: () => ipcRenderer.invoke('session:clearActiveQuestion'),
  toggleCorrectAnswer: () => ipcRenderer.invoke('session:toggleCorrectAnswer'),
  setCorrectAnswer: (correctIndices: number[], show?: boolean) =>
    ipcRenderer.invoke('session:setCorrectAnswer', correctIndices, show),
  toggleDanmaku: (opts) => ipcRenderer.invoke('session:toggleDanmaku', opts),
  awardPoints: (studentId, points, reason) =>
    ipcRenderer.invoke('session:awardPoints', { studentId, points, reason }),
  awardPointsBatch: (items) =>
    ipcRenderer.invoke('session:awardPointsBatch', { items }),
  muteStudent: (studentId, muted) =>
    ipcRenderer.invoke('session:muteStudent', { studentId, muted }),
  listPendingSessions: (profile) => ipcRenderer.invoke('session:listPending', profile),
  exportAndCleanupSession: (opts) => ipcRenderer.invoke('session:exportAndCleanup', opts),
  purgeCloudSession: (profile, sessionId) =>
    ipcRenderer.invoke('session:purgeCloud', { profile, sessionId }),
  openLocalPath: (targetPath) => ipcRenderer.invoke('shell:openPath', targetPath),
  setUrlMode: (mode) => ipcRenderer.invoke('session:setUrlMode', mode),
  restartTunnel: () => ipcRenderer.invoke('session:restartTunnel'),
  setOverlayInteractive: (interactive) => ipcRenderer.send('overlay:setInteractive', interactive),
  getOverlaySafeInsets: () => ipcRenderer.invoke('overlay:getSafeInsets'),
  onOverlaySafeInsets: (cb) => {
    const handler = (_event: Electron.IpcRendererEvent, insets: OverlaySafeInsets) => cb(insets);
    ipcRenderer.on('overlay:safeInsets', handler);
    return () => ipcRenderer.removeListener('overlay:safeInsets', handler);
  },
  openDashboard: () => ipcRenderer.send('dashboard:show'),
  generateQrDataUrl: (text) => ipcRenderer.invoke('qr:generate', text),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (patch) => ipcRenderer.invoke('settings:save', patch),
  testGeminiConnection: (apiKey, model) =>
    ipcRenderer.invoke('settings:testGemini', { apiKey, model }),
  autoDetectAiQuestionFromImage: (params) =>
    ipcRenderer.invoke('ai:autoDetectFromImage', params),
  generateAiQuestionFromImage: (params) => ipcRenderer.invoke('ai:generateFromImage', params),
  summarizeActiveShortAnswers: () => ipcRenderer.invoke('ai:summarizeActive'),
  startLiveCaption: (opts) => ipcRenderer.invoke('caption:start', opts),
  startSilentTranscript: (opts) => ipcRenderer.invoke('transcript:start', opts || {}),
  changeCaptionLanguage: (language) => ipcRenderer.invoke('caption:changeLanguage', language),
  sendCaptionAudio: (chunk) => ipcRenderer.send('voice:audio', chunk),
  sendVoiceAudio: (chunk) => ipcRenderer.send('voice:audio', chunk),
  stopLiveCaption: () => ipcRenderer.send('voice:stop'),
  stopVoiceRecording: () => ipcRenderer.send('voice:stop'),
  getTranscriptStatus: () => ipcRenderer.invoke('transcript:status'),
  onCaptionUpdate: (cb) => {
    const handler = (_event: Electron.IpcRendererEvent, update: CaptionUpdateEvent) => cb(update);
    ipcRenderer.on('caption:update', handler);
    return () => ipcRenderer.removeListener('caption:update', handler);
  },
  onTranscriptStatus: (cb) => {
    const handler = (_event: Electron.IpcRendererEvent, status: TranscriptStatusSnapshot) => cb(status);
    ipcRenderer.on('transcript:status', handler);
    return () => ipcRenderer.removeListener('transcript:status', handler);
  },
  onSessionUpdate: (cb) => {
    const handler = (_event: Electron.IpcRendererEvent, snapshot: SessionSnapshot) => cb(snapshot);
    ipcRenderer.on('session:updated', handler);
    return () => ipcRenderer.removeListener('session:updated', handler);
  },
  onOverlayCommand: (cb) => {
    const handler = (_event: Electron.IpcRendererEvent, cmd: OverlayCommand) => cb(cmd);
    ipcRenderer.on('overlay:command', handler);
    return () => ipcRenderer.removeListener('overlay:command', handler);
  },
  onExportCompleted: (cb) => {
    const handler = (_event: Electron.IpcRendererEvent, result: ExportSessionResult) => cb(result);
    ipcRenderer.on('export:completed', handler);
    return () => ipcRenderer.removeListener('export:completed', handler);
  },
};

contextBridge.exposeInMainWorld('soilAPI', api);
