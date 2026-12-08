import { create } from 'zustand';
import type {
  DocumentOutputFormat,
  GlobalConfig,
  ImageItem,
  ItemOverrides,
  MediaOutputFormat,
  Mp4VideoCodec,
  OutputFormat,
  UserPreset,
  ValidationAlert,
} from '../types';
import {
  DEFAULT_QUALITY,
  MAX_SAFE_PIXELS,
  getAllowedOutputFormats,
  getMimeForFormat,
  readImageDimensions,
  sanitizeMaxWidth,
  sanitizeQuality,
  validateSupportedFile,
} from '../utils/fileHelpers';
import { extractSvgDimensions, optimizeSvg, rasterizeSvgToPngBuffer } from '../utils/svgHelpers';
import { workerPool } from '../workers/pool';

export const CONFIG_STORAGE_KEY = 'pixelforge_config_v1';
export const PRESETS_STORAGE_KEY = 'pixelforge_presets_v1';
export const LGPD_ACK_STORAGE_KEY = 'pixelforge_lgpd_ack_v1';

export const DEFAULT_CONFIG: GlobalConfig = {
  formatoSaida: 'webp',
  qualidade: DEFAULT_QUALITY,
  esforco: 4,
  larguraMaxima: null,
  naoAmpliarMenores: true,
  corFundoJpeg: '#FFFFFF',
  formatoSaidaMidia: 'mp4',
  codecVideoMp4: 'h264',
  bitrateAudioKbps: 192,
  formatoSaidaDocumento: 'pdf',
};

export const BUILT_IN_PRESETS: UserPreset[] = [
  {
    id: 'builtin-balanced',
    nome: 'Padrão Equilibrado',
    descricao: 'WebP • Q:80 • Original',
    formatoSaida: 'webp',
    qualidade: 80,
    larguraMaxima: null,
    builtIn: true,
  },
  {
    id: 'builtin-hero',
    nome: 'Web Hero',
    descricao: 'WebP • Q:80 • 1920px',
    formatoSaida: 'webp',
    qualidade: 80,
    larguraMaxima: 1920,
    builtIn: true,
  },
  {
    id: 'builtin-blog',
    nome: 'Blog / Thumb',
    descricao: 'WebP • Q:75 • 800px',
    formatoSaida: 'webp',
    qualidade: 75,
    larguraMaxima: 800,
    builtIn: true,
  },
  {
    id: 'builtin-min',
    nome: 'Arquivo Mínimo',
    descricao: 'AVIF • Q:60 • Original',
    formatoSaida: 'avif',
    qualidade: 60,
    larguraMaxima: null,
    builtIn: true,
  },
];

const VALID_IMAGE_FORMATS: OutputFormat[] = ['avif', 'webp', 'jpeg', 'png', 'gif', 'svg', 'pdf'];
const VALID_MEDIA_FORMATS: MediaOutputFormat[] = ['mp4', 'webm', 'mp3', 'gif'];
const VALID_DOC_FORMATS: DocumentOutputFormat[] = [
  'pdf',
  'docx',
  'xlsx',
  'txt',
  'png',
  'jpeg',
  'webp',
  'avif',
];

function loadConfigFromStorage(): GlobalConfig {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CONFIG };
    const parsed = JSON.parse(raw) as Partial<GlobalConfig>;
    return {
      formatoSaida: VALID_IMAGE_FORMATS.includes(parsed.formatoSaida as OutputFormat)
        ? (parsed.formatoSaida as OutputFormat)
        : DEFAULT_CONFIG.formatoSaida,
      qualidade: sanitizeQuality(parsed.qualidade ?? DEFAULT_CONFIG.qualidade),
      esforco:
        typeof parsed.esforco === 'number' && Number.isFinite(parsed.esforco)
          ? Math.min(9, Math.max(1, Math.round(partialOrValue(parsed.esforco))))
          : DEFAULT_CONFIG.esforco,
      larguraMaxima: sanitizeMaxWidth(parsed.larguraMaxima),
      naoAmpliarMenores:
        typeof parsed.naoAmpliarMenores === 'boolean'
          ? parsed.naoAmpliarMenores
          : DEFAULT_CONFIG.naoAmpliarMenores,
      corFundoJpeg:
        typeof parsed.corFundoJpeg === 'string' && /^#[0-9a-fA-F]{3,6}$/.test(parsed.corFundoJpeg)
          ? parsed.corFundoJpeg
          : DEFAULT_CONFIG.corFundoJpeg,
      formatoSaidaMidia: VALID_MEDIA_FORMATS.includes(
        parsed.formatoSaidaMidia as MediaOutputFormat
      )
        ? (parsed.formatoSaidaMidia as MediaOutputFormat)
        : DEFAULT_CONFIG.formatoSaidaMidia,
      codecVideoMp4:
        parsed.codecVideoMp4 === 'h265' ? 'h265' : DEFAULT_CONFIG.codecVideoMp4,
      bitrateAudioKbps:
        typeof parsed.bitrateAudioKbps === 'number' && Number.isFinite(parsed.bitrateAudioKbps)
          ? Math.min(320, Math.max(64, Math.round(parsed.bitrateAudioKbps)))
          : DEFAULT_CONFIG.bitrateAudioKbps,
      formatoSaidaDocumento: VALID_DOC_FORMATS.includes(
        parsed.formatoSaidaDocumento as DocumentOutputFormat
      )
        ? (parsed.formatoSaidaDocumento as DocumentOutputFormat)
        : DEFAULT_CONFIG.formatoSaidaDocumento,
    };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

function partialOrValue(v: number): number {
  return v;
}

function saveConfigToStorage(config: GlobalConfig): void {
  try {
    localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function loadCustomPresetsFromStorage(): UserPreset[] {
  try {
    const raw = localStorage.getItem(PRESETS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((p): p is UserPreset => Boolean(p && typeof p.id === 'string' && typeof p.nome === 'string'))
      .map((p) => ({
        id: p.id,
        nome: p.nome.slice(0, 40),
        formatoSaida: VALID_IMAGE_FORMATS.includes(p.formatoSaida)
          ? p.formatoSaida
          : 'webp',
        qualidade: sanitizeQuality(p.qualidade),
        larguraMaxima: sanitizeMaxWidth(p.larguraMaxima),
        builtIn: false,
      }));
  } catch {
    return [];
  }
}

function saveCustomPresetsToStorage(presets: UserPreset[]): void {
  try {
    localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(presets));
  } catch {
    // Ignore storage errors
  }
}

export function resolveItemOutputFormat(item: ImageItem, config: GlobalConfig): OutputFormat {
  const allowed = getAllowedOutputFormats(item.inputFormat);
  if (item.overrides.formatoSaida && allowed.includes(item.overrides.formatoSaida)) {
    return item.overrides.formatoSaida;
  }
  if (item.category === 'audio') {
    return 'mp3';
  }
  if (item.category === 'video') {
    return allowed.includes(config.formatoSaidaMidia)
      ? config.formatoSaidaMidia
      : allowed[0];
  }
  if (item.category === 'document') {
    return allowed.includes(config.formatoSaidaDocumento)
      ? config.formatoSaidaDocumento
      : allowed[0];
  }
  return allowed.includes(config.formatoSaida) ? config.formatoSaida : allowed[0];
}

function revokeResultUrl(item: ImageItem): void {
  if (item.resultado?.urlBlobSaida) {
    URL.revokeObjectURL(item.resultado.urlBlobSaida);
  }
}

function revokeAllItemUrls(item: ImageItem): void {
  if (item.urlPreviewOriginal) {
    URL.revokeObjectURL(item.urlPreviewOriginal);
  }
  revokeResultUrl(item);
}

let globalReprocessTimer: ReturnType<typeof setTimeout> | null = null;
const itemReprocessTimers = new Map<string, ReturnType<typeof setTimeout>>();

export interface QueueState {
  config: GlobalConfig;
  customPresets: UserPreset[];
  items: ImageItem[];
  alerts: ValidationAlert[];
  compareItemId: string | null;

  addFiles: (files: File[]) => Promise<void>;
  updateConfig: (partial: Partial<GlobalConfig>, immediate?: boolean) => void;
  resetConfig: () => void;
  applyPreset: (preset: UserPreset) => void;
  saveCustomPreset: (name: string) => void;
  deleteCustomPreset: (id: string) => void;
  updateItemOverrides: (id: string, overrides: ItemOverrides, immediate?: boolean) => void;
  clearItemOverrides: (id: string) => void;
  removeItem: (id: string) => void;
  clearAll: () => void;
  reprocessItem: (id: string) => Promise<void>;
  reprocessAll: () => void;
  dismissAlert: (id: string) => void;
  clearAlerts: () => void;
  setCompareItemId: (id: string | null) => void;
  revokeAllUrls: () => void;
  purgeAllLocalData: () => Promise<void>;
}

export const useQueueStore = create<QueueState>((set, get) => ({
  config: loadConfigFromStorage(),
  customPresets: loadCustomPresetsFromStorage(),
  items: [],
  alerts: [],
  compareItemId: null,

  addFiles: async (files: File[]) => {
    const newAlerts: ValidationAlert[] = [];
    const preparedItems: ImageItem[] = [];

    for (const file of files) {
      const validation = await validateSupportedFile(file);
      if (!validation.valid) {
        newAlerts.push({
          id: crypto.randomUUID(),
          fileName: file.name,
          message: validation.reason,
          type: 'error',
        });
        continue;
      }

      try {
        let dims = { width: 0, height: 0 };
        let urlPreviewOriginal = '';

        if (validation.category === 'image') {
          if (validation.format === 'svg') {
            try {
              dims = await readImageDimensions(file);
            } catch {
              dims = extractSvgDimensions(await file.text());
            }
          } else {
            dims = await readImageDimensions(file);
          }
          urlPreviewOriginal = URL.createObjectURL(file);
        } else if (validation.category === 'audio' || validation.category === 'video') {
          urlPreviewOriginal = URL.createObjectURL(file);
        }

        preparedItems.push({
          id: crypto.randomUUID(),
          file,
          nomeOriginal: file.name,
          mimeOriginal: file.type || getMimeForFormat(validation.format as OutputFormat),
          inputFormat: validation.format,
          category: validation.category,
          tamanhoOriginalBytes: file.size,
          larguraOriginal: dims.width,
          alturaOriginal: dims.height,
          overrides: {},
          status: 'queued',
          urlPreviewOriginal,
          resultado: null,
          revision: 1,
        });
      } catch {
        newAlerts.push({
          id: crypto.randomUUID(),
          fileName: file.name,
          message: `Não foi possível ler '${file.name}'. O arquivo pode estar corrompido.`,
          type: 'error',
        });
      }
    }

    if (newAlerts.length > 0) {
      set((state) => ({
        alerts: [...newAlerts, ...state.alerts].slice(0, 6),
      }));
    }

    if (preparedItems.length === 0) return;

    set((state) => ({
      items: [...state.items, ...preparedItems],
    }));

    for (const item of preparedItems) {
      void get().reprocessItem(item.id);
    }
  },

  updateConfig: (partial, immediate = false) => {
    const current = get().config;
    const next: GlobalConfig = {
      ...current,
      ...partial,
      qualidade:
        partial.qualidade !== undefined
          ? sanitizeQuality(partial.qualidade)
          : current.qualidade,
      larguraMaxima:
        partial.larguraMaxima !== undefined
          ? sanitizeMaxWidth(partial.larguraMaxima)
          : current.larguraMaxima,
      esforco:
        partial.esforco !== undefined
          ? Math.min(9, Math.max(1, Math.round(partial.esforco)))
          : current.esforco,
      bitrateAudioKbps:
        partial.bitrateAudioKbps !== undefined
          ? Math.min(320, Math.max(64, Math.round(partial.bitrateAudioKbps)))
          : current.bitrateAudioKbps,
    };

    saveConfigToStorage(next);
    set({ config: next });

    if (get().items.length === 0) return;

    if (globalReprocessTimer) {
      clearTimeout(globalReprocessTimer);
      globalReprocessTimer = null;
    }

    const trigger = () => {
      const changedKeys = Object.keys(partial) as (keyof GlobalConfig)[];
      const items = get().items;
      for (const item of items) {
        const affectsItem = changedKeys.some((key) => {
          if (key === 'formatoSaida') {
            return item.category === 'image' && item.overrides.formatoSaida === undefined;
          }
          if (key === 'formatoSaidaMidia' || key === 'codecVideoMp4' || key === 'bitrateAudioKbps') {
            return item.category === 'audio' || item.category === 'video';
          }
          if (key === 'formatoSaidaDocumento') {
            return item.category === 'document' && item.overrides.formatoSaida === undefined;
          }
          if (key === 'qualidade') return item.overrides.qualidade === undefined;
          if (key === 'larguraMaxima') return item.overrides.larguraMaxima === undefined;
          return true;
        });
        if (affectsItem) {
          void get().reprocessItem(item.id);
        }
      }
    };

    if (immediate) {
      trigger();
    } else {
      globalReprocessTimer = setTimeout(trigger, 250);
    }
  },

  resetConfig: () => {
    const restored = { ...DEFAULT_CONFIG };
    saveConfigToStorage(restored);
    set({ config: restored });
    if (globalReprocessTimer) {
      clearTimeout(globalReprocessTimer);
      globalReprocessTimer = null;
    }
    if (get().items.length > 0) {
      get().reprocessAll();
    }
  },

  applyPreset: (preset) => {
    get().updateConfig(
      {
        formatoSaida: preset.formatoSaida,
        qualidade: preset.qualidade,
        larguraMaxima: preset.larguraMaxima,
      },
      true
    );
  },

  saveCustomPreset: (name) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const { config, customPresets } = get();
    const newPreset: UserPreset = {
      id: `custom-${crypto.randomUUID()}`,
      nome: trimmed.slice(0, 40),
      descricao: `${config.formatoSaida.toUpperCase()} • Q:${config.qualidade} • ${
        config.larguraMaxima ? `${config.larguraMaxima}px` : 'Original'
      }`,
      formatoSaida: config.formatoSaida,
      qualidade: config.qualidade,
      larguraMaxima: config.larguraMaxima,
      builtIn: false,
    };
    const next = [...customPresets, newPreset];
    saveCustomPresetsToStorage(next);
    set({ customPresets: next });
  },

  deleteCustomPreset: (id) => {
    const next = get().customPresets.filter((p) => p.id !== id);
    saveCustomPresetsToStorage(next);
    set({ customPresets: next });
  },

  updateItemOverrides: (id, overrides, immediate = false) => {
    set((state) => ({
      items: state.items.map((item) => {
        if (item.id !== id) return item;
        const merged: ItemOverrides = { ...item.overrides, ...overrides };
        if (merged.qualidade !== undefined) {
          merged.qualidade = sanitizeQuality(merged.qualidade);
        }
        if (overrides.larguraMaxima !== undefined) {
          merged.larguraMaxima = sanitizeMaxWidth(overrides.larguraMaxima);
        }
        return { ...item, overrides: merged };
      }),
    }));

    const existingTimer = itemReprocessTimers.get(id);
    if (existingTimer) {
      clearTimeout(existingTimer);
      itemReprocessTimers.delete(id);
    }

    if (immediate) {
      void get().reprocessItem(id);
    } else {
      const timer = setTimeout(() => {
        itemReprocessTimers.delete(id);
        void get().reprocessItem(id);
      }, 250);
      itemReprocessTimers.set(id, timer);
    }
  },

  clearItemOverrides: (id) => {
    set((state) => ({
      items: state.items.map((item) =>
        item.id === id ? { ...item, overrides: {} } : item
      ),
    }));
    void get().reprocessItem(id);
  },

  removeItem: (id) => {
    const target = get().items.find((i) => i.id === id);
    if (target) {
      revokeAllItemUrls(target);
    }
    const existingTimer = itemReprocessTimers.get(id);
    if (existingTimer) {
      clearTimeout(existingTimer);
      itemReprocessTimers.delete(id);
    }
    workerPool.cancelQueued(id);
    set((state) => ({
      items: state.items.filter((i) => i.id !== id),
      compareItemId: state.compareItemId === id ? null : state.compareItemId,
    }));
  },

  clearAll: () => {
    if (globalReprocessTimer) {
      clearTimeout(globalReprocessTimer);
      globalReprocessTimer = null;
    }
    for (const timer of itemReprocessTimers.values()) {
      clearTimeout(timer);
    }
    itemReprocessTimers.clear();
    workerPool.clearQueue();

    for (const item of get().items) {
      revokeAllItemUrls(item);
    }
    set({ items: [], compareItemId: null });
  },

  reprocessAll: () => {
    const items = get().items;
    for (const item of items) {
      void get().reprocessItem(item.id);
    }
  },

  reprocessItem: async (id) => {
    const existing = get().items.find((i) => i.id === id);
    if (!existing) return;

    const config = get().config;
    const targetFormat = resolveItemOutputFormat(existing, config);
    const targetQuality = existing.overrides.qualidade ?? config.qualidade;
    const targetMaxWidth =
      existing.overrides.larguraMaxima !== undefined
        ? existing.overrides.larguraMaxima
        : config.larguraMaxima;
    const targetMp4Codec: Mp4VideoCodec =
      existing.overrides.codecVideoMp4 ?? config.codecVideoMp4;
    const targetBitrate = existing.overrides.bitrateAudioKbps ?? config.bitrateAudioKbps;

    // OOM guard for ultra-high-resolution raster images without resize cap
    if (existing.category === 'image' && existing.inputFormat !== 'svg') {
      const totalPixels = existing.larguraOriginal * existing.alturaOriginal;
      if (totalPixels > MAX_SAFE_PIXELS && !targetMaxWidth) {
        revokeResultUrl(existing);
        set((state) => ({
          items: state.items.map((item) =>
            item.id === id
              ? {
                  ...item,
                  status: 'error',
                  errorMessage: `Imagem muito grande (${existing.larguraOriginal}×${existing.alturaOriginal}px). Defina uma Largura Máxima (ex.: 1920px) para evitar estouro de memória.`,
                  resultado: null,
                }
              : item
          ),
        }));
        return;
      }
    }

    const nextRevision = existing.revision + 1;
    revokeResultUrl(existing);

    set((state) => ({
      items: state.items.map((item) =>
        item.id === id
          ? {
              ...item,
              revision: nextRevision,
              status: 'queued',
              progress: 0,
              errorMessage: undefined,
              warningMessage: undefined,
              resultado: null,
            }
          : item
      ),
    }));

    const updateProgress = (pct: number) => {
      set((state) => ({
        items: state.items.map((item) =>
          item.id === id && item.revision === nextRevision
            ? { ...item, progress: pct }
            : item
        ),
      }));
    };

    try {
      set((state) => ({
        items: state.items.map((item) =>
          item.id === id && item.revision === nextRevision
            ? { ...item, status: 'processing', progress: 0 }
            : item
        ),
      }));

      let outBlob: Blob;
      let width = existing.larguraOriginal;
      let height = existing.alturaOriginal;
      let elapsedMs = 1;
      let outputFileName: string | undefined;
      let extraNote: string | undefined;

      if (existing.category === 'document') {
        const { processDocumentFile } = await import('../utils/documentProcessor');
        const docRes = await processDocumentFile({
          file: existing.file,
          inputFormat: existing.inputFormat,
          outputFormat: targetFormat,
          quality: targetQuality,
          effort: config.esforco,
          maxWidth: targetMaxWidth,
          noUpscale: config.naoAmpliarMenores,
          jpegBgColor: config.corFundoJpeg,
          onProgress: updateProgress,
        });
        outBlob = docRes.blob;
        width = docRes.width ?? 0;
        height = docRes.height ?? 0;
        elapsedMs = docRes.elapsedMs;
        outputFileName = docRes.outputFileName;
        extraNote = docRes.extraNote;
      } else if (
        existing.category === 'audio' ||
        existing.category === 'video' ||
        (existing.inputFormat === 'gif' &&
          (targetFormat === 'mp4' || targetFormat === 'webm'))
      ) {
        const { processMediaFile } = await import('../utils/mediaProcessor');
        const mediaRes = await processMediaFile({
          file: existing.file,
          inputFormat: existing.inputFormat,
          outputFormat: targetFormat as MediaOutputFormat,
          quality: targetQuality,
          maxWidth: targetMaxWidth,
          noUpscale: config.naoAmpliarMenores,
          mp4Codec: targetMp4Codec,
          audioBitrateKbps: targetBitrate,
          onProgress: updateProgress,
        });
        outBlob = mediaRes.blob;
        elapsedMs = mediaRes.elapsedMs;
      } else if (existing.inputFormat === 'svg' && targetFormat === 'svg') {
        const start = performance.now();
        const rawText = await existing.file.text();
        const optimized = optimizeSvg(rawText);
        outBlob = new Blob([optimized], { type: 'image/svg+xml;charset=utf-8' });
        elapsedMs = Math.max(1, Math.round(performance.now() - start));
      } else if (targetFormat === 'pdf') {
        const start = performance.now();
        const { createPdfFromImage } = await import('../utils/documentProcessor');
        const pdfRes = await createPdfFromImage(
          existing.file,
          existing.inputFormat,
          targetQuality,
          targetMaxWidth,
          config.naoAmpliarMenores,
          config.corFundoJpeg
        );
        const copy = new Uint8Array(pdfRes.bytes.byteLength);
        copy.set(pdfRes.bytes);
        outBlob = new Blob([copy.buffer], { type: getMimeForFormat('pdf') });
        width = pdfRes.width;
        height = pdfRes.height;
        elapsedMs = Math.max(1, Math.round(performance.now() - start));
      } else {
        let inputBuffer: ArrayBuffer;
        let workerInputFormat = existing.inputFormat;
        let workerMaxWidth = targetMaxWidth;

        if (existing.inputFormat === 'svg') {
          const raster = await rasterizeSvgToPngBuffer(
            existing.file,
            targetMaxWidth,
            config.naoAmpliarMenores
          );
          inputBuffer = raster.buffer;
          workerInputFormat = 'png';
          workerMaxWidth = null;
        } else {
          inputBuffer = await existing.file.arrayBuffer();
        }

        const currentAfterRead = get().items.find((i) => i.id === id);
        if (!currentAfterRead || currentAfterRead.revision !== nextRevision) {
          return;
        }

        const workerResult = await workerPool.enqueue(id, nextRevision, {
          buffer: inputBuffer,
          inputFormat: workerInputFormat,
          outputFormat: targetFormat,
          quality: targetQuality,
          effort: config.esforco,
          maxWidth: workerMaxWidth,
          noUpscale: config.naoAmpliarMenores,
          jpegBgColor: config.corFundoJpeg,
        });

        if (!workerResult) {
          return;
        }

        outBlob = new Blob([workerResult.buffer], {
          type: getMimeForFormat(targetFormat),
        });
        width = workerResult.width;
        height = workerResult.height;
        elapsedMs = workerResult.elapsedMs;
      }

      const latest = get().items.find((i) => i.id === id);
      if (!latest || latest.revision !== nextRevision) {
        return;
      }

      const outUrl = URL.createObjectURL(outBlob);
      const economy =
        latest.tamanhoOriginalBytes > 0
          ? ((latest.tamanhoOriginalBytes - outBlob.size) /
              latest.tamanhoOriginalBytes) *
            100
          : 0;

      set((state) => ({
        items: state.items.map((item) =>
          item.id === id && item.revision === nextRevision
            ? {
                ...item,
                status: 'done',
                progress: 100,
                resultado: {
                  formatoFinal: targetFormat,
                  tamanhoFinalBytes: outBlob.size,
                  larguraFinal: width,
                  alturaFinal: height,
                  economiaPercentual: economy,
                  tempoMs: elapsedMs,
                  urlBlobSaida: outUrl,
                  blob: outBlob,
                  outputFileName,
                  extraNote,
                },
              }
            : item
        ),
      }));
    } catch (err) {
      console.warn(`[PixelForge] Erro ao processar '${existing.nomeOriginal}':`, err);
      const latest = get().items.find((i) => i.id === id);
      if (!latest || latest.revision !== nextRevision) return;

      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Erro ao ler ou converter arquivo.';

      set((state) => ({
        items: state.items.map((item) =>
          item.id === id && item.revision === nextRevision
            ? {
                ...item,
                status: 'error',
                progress: undefined,
                errorMessage: msg,
                resultado: null,
              }
            : item
        ),
      }));
    }
  },

  dismissAlert: (id) => {
    set((state) => ({
      alerts: state.alerts.filter((a) => a.id !== id),
    }));
  },

  clearAlerts: () => {
    set({ alerts: [] });
  },

  setCompareItemId: (id) => {
    set({ compareItemId: id });
  },

  revokeAllUrls: () => {
    for (const item of get().items) {
      revokeAllItemUrls(item);
    }
  },

  purgeAllLocalData: async () => {
    get().clearAll();
    try {
      localStorage.removeItem(CONFIG_STORAGE_KEY);
      localStorage.removeItem(PRESETS_STORAGE_KEY);
      localStorage.removeItem(LGPD_ACK_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    set({
      config: { ...DEFAULT_CONFIG },
      customPresets: [],
      alerts: [],
    });
    if (typeof caches !== 'undefined') {
      try {
        const keys = await caches.keys();
        await Promise.all(keys.map((key) => caches.delete(key)));
      } catch {
        // Ignore Cache Storage errors
      }
    }
  },
}));
