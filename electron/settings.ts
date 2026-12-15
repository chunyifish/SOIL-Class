import fs from 'fs';
import path from 'path';
import { AppSettings, GeminiModelId } from '../src/shared/types';

const DEFAULT_SETTINGS: AppSettings = {
  geminiApiKey: '',
  geminiModel: 'gemini-4-hydrogen',
  autoDetectSlideQuestion: true,
  fastAutoDetectModel: true,
  autoSendAfterAi: false,
  autoAiQualityScoring: true,
  defaultClassName: 'SOIL 互動課堂',
  defaultRoster: [],
};

const VALID_MODELS: GeminiModelId[] = ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'];

export class SettingsStore {
  private filePath: string;
  private settings: AppSettings = { ...DEFAULT_SETTINGS };

  constructor(dataDir: string) {
    fs.mkdirSync(dataDir, { recursive: true });
    this.filePath = path.join(dataDir, 'settings.json');
    this.load();
  }

  private load(): void {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<AppSettings>;
        const model = VALID_MODELS.includes(parsed.geminiModel as GeminiModelId)
          ? (parsed.geminiModel as GeminiModelId)
          : DEFAULT_SETTINGS.geminiModel;
        this.settings = {
          geminiApiKey: typeof parsed.geminiApiKey === 'string' ? parsed.geminiApiKey.trim() : '',
          geminiModel: model,
          autoDetectSlideQuestion:
            typeof parsed.autoDetectSlideQuestion === 'boolean'
              ? parsed.autoDetectSlideQuestion
              : true,
          fastAutoDetectModel:
            typeof parsed.fastAutoDetectModel === 'boolean'
              ? parsed.fastAutoDetectModel
              : true,
          autoSendAfterAi: Boolean(parsed.autoSendAfterAi),
          autoAiQualityScoring:
            typeof parsed.autoAiQualityScoring === 'boolean'
              ? parsed.autoAiQualityScoring
              : true,
          defaultClassName:
            typeof parsed.defaultClassName === 'string' && parsed.defaultClassName.trim()
              ? parsed.defaultClassName.trim()
              : DEFAULT_SETTINGS.defaultClassName,
          defaultRoster: Array.isArray(parsed.defaultRoster)
            ? parsed.defaultRoster.map((s) => String(s).trim()).filter(Boolean)
            : [],
        };
      }
    } catch (err) {
      console.error('[SettingsStore] 讀取設定失敗，改用預設值:', err);
      this.settings = { ...DEFAULT_SETTINGS };
    }
  }

  private save(): void {
    try {
      fs.writeFileSync(this.filePath, JSON.stringify(this.settings, null, 2), 'utf-8');
    } catch (err) {
      console.error('[SettingsStore] 寫入設定失敗:', err);
    }
  }

  get(): AppSettings {
    return {
      ...this.settings,
      defaultRoster: [...this.settings.defaultRoster],
    };
  }

  update(patch: Partial<AppSettings>): AppSettings {
    const nextModel =
      patch.geminiModel && VALID_MODELS.includes(patch.geminiModel)
        ? patch.geminiModel
        : this.settings.geminiModel;

    this.settings = {
      geminiApiKey:
        typeof patch.geminiApiKey === 'string'
          ? patch.geminiApiKey.trim()
          : this.settings.geminiApiKey,
      geminiModel: nextModel,
      autoDetectSlideQuestion:
        typeof patch.autoDetectSlideQuestion === 'boolean'
          ? patch.autoDetectSlideQuestion
          : this.settings.autoDetectSlideQuestion,
      fastAutoDetectModel:
        typeof patch.fastAutoDetectModel === 'boolean'
          ? patch.fastAutoDetectModel
          : this.settings.fastAutoDetectModel,
      autoSendAfterAi:
        typeof patch.autoSendAfterAi === 'boolean'
          ? patch.autoSendAfterAi
          : this.settings.autoSendAfterAi,
      autoAiQualityScoring:
        typeof patch.autoAiQualityScoring === 'boolean'
          ? patch.autoAiQualityScoring
          : this.settings.autoAiQualityScoring,
      defaultClassName:
        typeof patch.defaultClassName === 'string' && patch.defaultClassName.trim()
          ? patch.defaultClassName.trim()
          : this.settings.defaultClassName,
      defaultRoster: Array.isArray(patch.defaultRoster)
        ? patch.defaultRoster.map((s) => String(s).trim()).filter(Boolean)
        : this.settings.defaultRoster,
    };
    this.save();
    return this.get();
  }
}
