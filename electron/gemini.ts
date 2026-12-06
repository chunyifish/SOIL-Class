import { GoogleGenAI } from '@google/genai';
import {
  AiGeneratedQuestionDraft,
  AiSummaryResult,
  GeminiModelId,
  Question,
  QuestionType,
  TextResponse,
} from '../src/shared/types';

function parseDataUrl(dataUrl: string): { mimeType: string; base64: string } {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) {
    throw new Error('無效的圖片資料格式');
  }
  return { mimeType: match[1], base64: match[2] };
}

function cleanJsonText(raw: string | null | undefined): string {
  const text = (raw || '').trim();
  if (!text) {
    throw new Error('Gemini 未回傳內容，請稍後再試');
  }
  return text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
}

export async function testGeminiConnection(
  apiKey: string,
  model: GeminiModelId
): Promise<{ ok: boolean; message: string }> {
  const key = apiKey.trim();
  if (!key) {
    return { ok: false, message: '請先輸入 Gemini API Key' };
  }

  try {
    const ai = new GoogleGenAI({ apiKey: key, apiVersion: 'v1beta' });
    const interaction = await ai.interactions.create({
      model,
      input: 'Reply with OK in two letters only.',
      store: false,
    });
    const out = (interaction.output_text || '').trim();
    return {
      ok: true,
      message: `連線成功（模型：${model}${out ? `，回應：${out.slice(0, 20)}` : ''}）`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, message: `連線失敗：${msg}` };
  }
}

export async function generateQuestionFromSlideImage(params: {
  apiKey: string;
  model: GeminiModelId;
  screenshotDataUrl: string;
  targetType: QuestionType;
  allowMultiple?: boolean;
  isTrueFalse?: boolean;
  customHint?: string;
}): Promise<AiGeneratedQuestionDraft> {
  const key = params.apiKey.trim();
  if (!key) {
    throw new Error('尚未設定 Gemini API Key，請先到主視窗「AI 設定」填入 API Key。');
  }

  const { mimeType, base64 } = parseDataUrl(params.screenshotDataUrl);
  const ai = new GoogleGenAI({ apiKey: key, apiVersion: 'v1beta' });

  const mcqSubInstruction = params.isTrueFalse
    ? '老師選擇【是非題】。若截圖中「已經有」是非題或待判斷對錯的陳述句，請忠實辨識原題幹並將 detectedFromSlide 設為 true；若截圖中沒有明列是非題，請依據畫面文字或圖表設計一句明確的對錯判斷陳述句，將 detectedFromSlide 設為 false。options 必須固定只回傳 2 個選項 ["是（正確）", "否（錯誤）"]（絕對不可編造第 3、第 4 個選項），allowMultiple 必須為 false，correctIndices 必須為 [0]（代表正確）或 [1]（代表錯誤）。'
    : params.allowMultiple
    ? '老師選擇【多選題】。若截圖中「已經有」老師準備好的題目與選項，請忠實辨識原題幹與所有選項（去除選項前的 A./B. 編號，嚴格保留原選項數量與內容，絕不可額外編造多餘選項），將 detectedFromSlide 設為 true，並判斷所有正確選項的 0-based 索引放入 correctIndices（allowMultiple 設為 true）；僅在截圖中沒有明列選項時，才依據圖片文字或圖表設計一題 4 選項多選題（至少 2 個正解），將 detectedFromSlide 設為 false。'
    : '老師選擇【單選題】。若截圖中「已經有」老師準備好的題目與選項（來自簡報、Word、PDF 或考卷，不論原本是 2、3、4 或 5 個選項），請務必忠實辨識原題幹與原有選項（去除選項前的 A./B. 編號，嚴格保留原選項數量，絕不可硬湊或編造多餘選項），將 detectedFromSlide 設為 true，並判斷正確選項的 0-based 索引放入 correctIndices；僅在截圖中沒有明列選項時，才依據畫面文字與圖表設計一題有深度的 4 選項單選題（檢核理解而非死背），將 detectedFromSlide 設為 false。';

  const typeInstruction: Record<QuestionType, string> = {
    mcq: mcqSubInstruction,
    wordcloud:
      '老師選擇【文字雲】。若截圖中已經寫有提問句，請忠實辨識原題並設 detectedFromSlide=true；否則依據畫面內容設計一句引導全班輸入 1–2 個關鍵字的文字雲提問（detectedFromSlide=false）。options 與 correctIndices 皆回傳空陣列。',
    short_answer:
      '老師選擇【簡答題】。若截圖中已經寫有問答題目，請忠實辨識原題並設 detectedFromSlide=true；否則依據畫面內容或圖表設計一句引導學生提出判斷、理由或案例的簡答題（detectedFromSlide=false）。options 與 correctIndices 皆回傳空陣列。',
    pin:
      '老師選擇【圖上點選題】（學生會在剛才這張截圖上點擊一個位置）。若截圖已有指認題目請忠實辨識（detectedFromSlide=true）；否則請針對這張圖片或圖表，設計一句明確指示學生在圖上「點出特定位置／區域／錯誤處」的題目（detectedFromSlide=false）。options 與 correctIndices 皆回傳空陣列。',
    drawing:
      '老師選擇【截圖手繪題】（學生會在剛才這張截圖上圈選或畫線標記）。若截圖已有操作指令請忠實辨識（detectedFromSlide=true）；否則設計一句引導學生在圖上圈出重點或畫出關係的題目（detectedFromSlide=false）。options 與 correctIndices 皆回傳空陣列。',
  };

  const promptText = [
    '你是 SOIL Class 的課堂即時互動出題助理，請以「臺灣繁體中文」回覆（若截圖原題為英文專業名詞可保留原文並以中文順暢呈現）。',
    '核心原則：老師上課時常會把簡報、Word 或網頁中「已經寫好的題目」直接截圖給你，此時你必須優先精準辨識原題與選項；若截圖只是教材或圖表，才由你協助擬題。',
    typeInstruction[params.targetType],
    params.customHint?.trim() ? `老師補充需求：${params.customHint.trim()}` : '',
    '請保持題目與選項精簡清晰、適合投影與手機閱讀；explanation 請用 1–2 句提供老師講評用的正解理由或現場追問建議。',
  ]
    .filter(Boolean)
    .join('\n');

  const schema = {
    type: 'object',
    properties: {
      detectedFromSlide: {
        type: 'boolean',
        description: 'true 表示截圖中原本就已有題目而直接辨識；false 表示依據教材圖片新出題',
      },
      title: {
        type: 'string',
        description: '繁體中文題目標題',
      },
      options: {
        type: 'array',
        items: { type: 'string' },
        description: '選擇題的選項文字陣列（2–6 個；非選擇題回傳空陣列）',
      },
      allowMultiple: {
        type: 'boolean',
        description: '是否為多選題',
      },
      correctIndices: {
        type: 'array',
        items: { type: 'integer' },
        description: '正確答案的 0-based 索引陣列（非選擇題回傳空陣列）',
      },
      explanation: {
        type: 'string',
        description: '給老師講評參考的 1–2 句正解理由或追問建議',
      },
    },
    required: [
      'detectedFromSlide',
      'title',
      'options',
      'allowMultiple',
      'correctIndices',
      'explanation',
    ],
  };

  const response = await ai.interactions.create({
    model: params.model,
    input: [
      {
        type: 'user_input',
        content: [
          { type: 'text', text: promptText },
          { type: 'image', data: base64, mime_type: mimeType as 'image/jpeg' | 'image/png' },
        ],
      },
    ],
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema,
    },
    store: false,
  });

  const parsed = JSON.parse(cleanJsonText(response.output_text)) as {
    detectedFromSlide?: boolean;
    title?: string;
    options?: string[];
    allowMultiple?: boolean;
    correctIndices?: number[];
    explanation?: string;
  };

  const cleanTitle = (parsed.title || '').trim() || '請根據畫面內容作答';
  const explanation = (parsed.explanation || '').trim();
  const id = `q-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

  let question: Question;
  if (params.targetType === 'mcq' && params.isTrueFalse) {
    const firstCorrect =
      Array.isArray(parsed.correctIndices) && parsed.correctIndices[0] === 1 ? 1 : 0;
    question = {
      id,
      type: 'mcq',
      title: cleanTitle,
      options: ['是（正確）', '否（錯誤）'],
      isTrueFalse: true,
      allowMultiple: false,
      correctIndices: [firstCorrect],
      captureScreen: true,
      durationSeconds: 30,
      explanation,
    };
  } else if (params.targetType === 'mcq') {
    const opts =
      Array.isArray(parsed.options) && parsed.options.length >= 2
        ? parsed.options.slice(0, 6).map((s) => String(s).trim()).filter(Boolean)
        : ['選項 A', '選項 B', '選項 C', '選項 D'];
    const validCorrect = Array.isArray(parsed.correctIndices)
      ? Array.from(
          new Set(
            parsed.correctIndices.filter((n) => Number.isInteger(n) && n >= 0 && n < opts.length)
          )
        ).sort((a, b) => a - b)
      : [0];

    question = {
      id,
      type: 'mcq',
      title: cleanTitle,
      options: opts,
      allowMultiple: Boolean(params.allowMultiple || parsed.allowMultiple || validCorrect.length > 1),
      correctIndices: validCorrect.length > 0 ? validCorrect : [0],
      captureScreen: true,
      durationSeconds: 45,
      explanation,
    };
  } else {
    question = {
      id,
      type: params.targetType,
      title: cleanTitle,
      captureScreen: true,
      durationSeconds: params.targetType === 'wordcloud' ? 60 : 90,
      explanation,
    };
  }

  return {
    question,
    screenshotDataUrl: params.screenshotDataUrl,
    explanation,
    detectedFromSlide: Boolean(parsed.detectedFromSlide),
  };
}

export async function summarizeShortAnswers(params: {
  apiKey: string;
  model: GeminiModelId;
  questionTitle: string;
  responses: TextResponse[];
}): Promise<AiSummaryResult> {
  const key = params.apiKey.trim();
  if (!key) {
    throw new Error('尚未設定 Gemini API Key，請先到主視窗「AI 設定」填入 API Key。');
  }
  if (params.responses.length === 0) {
    throw new Error('目前尚未收到學生回答，無法進行歸納。');
  }

  const ai = new GoogleGenAI({ apiKey: key, apiVersion: 'v1beta' });
  const sampleLines = params.responses
    .slice(0, 80)
    .map((r, i) => `${i + 1}. [${r.studentName}] ${r.text}`)
    .join('\n');

  const promptText = [
    '你是課堂即時互動教學助理，請以「臺灣繁體中文」精煉歸納全班學生的簡答內容，方便老師立即在投影幕上講評。',
    `題目：${params.questionTitle}`,
    `學生回答（共 ${params.responses.length} 份）：`,
    sampleLines,
    '請產出：一句整體脈絡總結（overview）、2–4 個核心觀點群組（keyThemes）、0–2 個值得釐清的常見迷思或盲點（misconceptions），以及一句老師接下來可延伸講評的建議（teachingTip）。',
  ].join('\n');

  const schema = {
    type: 'object',
    properties: {
      overview: { type: 'string', description: '1–2 句總結全班回答的整體趨勢' },
      keyThemes: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            theme: { type: 'string', description: '觀點群組短標題（8 字內）' },
            detail: { type: 'string', description: '代表性觀點摘要（1 句話）' },
            countEstimate: { type: 'string', description: '約略比例或份數，如「約 40%」或「3 份」' },
          },
          required: ['theme', 'detail', 'countEstimate'],
        },
      },
      misconceptions: {
        type: 'array',
        items: { type: 'string' },
        description: '值得老師現場釐清的迷思或忽略面向（若無可回傳空陣列）',
      },
      teachingTip: {
        type: 'string',
        description: '給老師現場銜接講評的一句教學切入建議',
      },
    },
    required: ['overview', 'keyThemes', 'misconceptions', 'teachingTip'],
  };

  const response = await ai.interactions.create({
    model: params.model,
    input: promptText,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema,
    },
    store: false,
  });

  const parsed = JSON.parse(cleanJsonText(response.output_text)) as AiSummaryResult;
  return {
    overview: parsed.overview || '已完成全班作答歸納。',
    keyThemes: Array.isArray(parsed.keyThemes) ? parsed.keyThemes.slice(0, 4) : [],
    misconceptions: Array.isArray(parsed.misconceptions) ? parsed.misconceptions.slice(0, 3) : [],
    teachingTip: parsed.teachingTip || '',
  };
}
