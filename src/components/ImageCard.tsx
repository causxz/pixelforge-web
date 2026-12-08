import { useState, type CSSProperties } from 'react';
import {
  ArrowRight,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Film,
  Loader2,
  Music,
  Play,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { resolveItemOutputFormat, useQueueStore } from '../store/useQueueStore';
import type { FileCategory, ImageItem, Mp4VideoCodec, OutputFormat } from '../types';
import {
  formatBytes,
  getAllowedOutputFormats,
  getOutputFileName,
  sanitizeMaxWidth,
  sanitizeQuality,
} from '../utils/fileHelpers';
import { downloadSingleItem } from '../utils/zipExporter';

interface ImageCardProps {
  item: ImageItem;
}

const VISUAL_COMPARE_FORMATS: OutputFormat[] = ['avif', 'webp', 'jpeg', 'png', 'gif', 'svg'];

const CATEGORY_BADGE_STYLE: Record<FileCategory, string> = {
  image: 'border-sky-500/20 bg-sky-500/10 text-sky-400',
  document: 'border-rose-500/20 bg-rose-500/10 text-rose-400',
  audio: 'border-violet-500/20 bg-violet-500/10 text-violet-400',
  video: 'border-violet-500/20 bg-violet-500/10 text-violet-400',
};

export function ImageCard({ item }: ImageCardProps) {
  const globalConfig = useQueueStore((s) => s.config);
  const updateItemOverrides = useQueueStore((s) => s.updateItemOverrides);
  const clearItemOverrides = useQueueStore((s) => s.clearItemOverrides);
  const removeItem = useQueueStore((s) => s.removeItem);
  const setCompareItemId = useQueueStore((s) => s.setCompareItemId);

  const [showOverrides, setShowOverrides] = useState(false);
  const [showMediaPlayer, setShowMediaPlayer] = useState(false);

  const allowedFormats = getAllowedOutputFormats(item.inputFormat);
  const activeFormat = resolveItemOutputFormat(item, globalConfig);
  const activeQuality = item.overrides.qualidade ?? globalConfig.qualidade;
  const activeMaxWidth =
    item.overrides.larguraMaxima !== undefined
      ? item.overrides.larguraMaxima
      : globalConfig.larguraMaxima;
  const activeMp4Codec: Mp4VideoCodec =
    item.overrides.codecVideoMp4 ?? globalConfig.codecVideoMp4;

  const hasOverrides =
    item.overrides.formatoSaida !== undefined ||
    item.overrides.qualidade !== undefined ||
    item.overrides.larguraMaxima !== undefined ||
    item.overrides.codecVideoMp4 !== undefined ||
    item.overrides.bitrateAudioKbps !== undefined;

  const res = item.resultado;
  const isLarger = res ? res.tamanhoFinalBytes > item.tamanhoOriginalBytes : false;
  const diffPercent = res
    ? Math.abs(res.economiaPercentual).toFixed(1).replace('.', ',')
    : null;

  const canVisualCompare =
    item.category === 'image' &&
    res !== null &&
    !res.outputFileName &&
    VISUAL_COMPARE_FORMATS.includes(res.formatoFinal);

  const canPlayMedia =
    res !== null &&
    (res.formatoFinal === 'mp3' ||
      res.formatoFinal === 'mp4' ||
      res.formatoFinal === 'webm');

  const displayOutputName =
    res?.outputFileName ?? getOutputFileName(item.nomeOriginal, activeFormat);

  const downloadOriginal = () => {
    const url = item.urlPreviewOriginal || URL.createObjectURL(item.file);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = item.nomeOriginal;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    if (!item.urlPreviewOriginal) {
      setTimeout(() => URL.revokeObjectURL(url), 3000);
    }
  };

  const renderThumbnail = () => {
    const thumbSrc =
      res && VISUAL_COMPARE_FORMATS.includes(res.formatoFinal) && !res.outputFileName
        ? res.urlBlobSaida
        : item.category === 'image'
          ? item.urlPreviewOriginal
          : null;

    if (thumbSrc) {
      return (
        <img
          src={thumbSrc}
          alt={item.nomeOriginal}
          className="h-full w-full object-cover"
        />
      );
    }

    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[#18181b] text-[#a1a1aa]">
        {item.category === 'audio' ? (
          <Music className="h-4 w-4 text-violet-400" strokeWidth={1.5} />
        ) : item.category === 'video' ? (
          <Film className="h-4 w-4 text-violet-400" strokeWidth={1.5} />
        ) : item.inputFormat === 'xlsx' ? (
          <FileSpreadsheet className="h-4 w-4 text-rose-400" strokeWidth={1.5} />
        ) : (
          <FileText className="h-4 w-4 text-rose-400" strokeWidth={1.5} />
        )}
        <span className="mt-0.5 font-mono text-[9px] font-medium uppercase text-[#71717a]">
          {item.inputFormat}
        </span>
      </div>
    );
  };

  return (
    <div className="rounded-lg border border-[#27272a] bg-[#121215] px-3.5 py-3 transition-colors duration-150 ease-out hover:border-[#3f3f46]">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        {/* Crisp 48x48 Thumbnail */}
        <div className="checkerboard-bg relative h-12 w-12 shrink-0 overflow-hidden rounded-md border border-[#27272a]">
          {renderThumbnail()}
          {item.status === 'processing' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#09090b]/75">
              <Loader2 className="h-4 w-4 animate-spin text-amber-400" />
              {typeof item.progress === 'number' && item.progress > 0 && (
                <span className="mt-0.5 font-mono text-[9px] tabular-nums text-[#f4f4f5]">
                  {item.progress}%
                </span>
              )}
            </div>
          )}
        </div>

        {/* File Info & Technical Metadata */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="truncate text-xs font-medium text-[#f4f4f5]">
              {item.nomeOriginal}
            </h3>

            <span
              className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase ${CATEGORY_BADGE_STYLE[item.category]}`}
            >
              {item.inputFormat === 'jpeg' ? 'JPG' : item.inputFormat}
            </span>

            <ArrowRight className="h-3 w-3 shrink-0 text-[#71717a]" strokeWidth={1.5} />

            <span className="rounded border border-[#27272a] bg-[#18181b] px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase text-[#f4f4f5]">
              {activeFormat === 'jpeg' ? 'JPG' : activeFormat}
            </span>

            <span className="truncate font-mono text-[11px] text-[#71717a]">
              {displayOutputName}
            </span>

            {hasOverrides && (
              <span className="rounded border border-amber-500/25 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-400">
                Custom
              </span>
            )}
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] tabular-nums text-[#71717a]">
            {item.larguraOriginal > 0 && item.alturaOriginal > 0 && (
              <span>
                {item.larguraOriginal}×{item.alturaOriginal}
                {res &&
                  res.larguraFinal > 0 &&
                  (res.larguraFinal !== item.larguraOriginal ||
                    res.alturaFinal !== item.alturaOriginal) && (
                    <span className="text-[#f4f4f5]">
                      {' → '}
                      {res.larguraFinal}×{res.alturaFinal}px
                    </span>
                  )}
              </span>
            )}

            <span>
              {formatBytes(item.tamanhoOriginalBytes)}
              {res && (
                <span className="text-[#f4f4f5]">
                  {' → '}
                  {formatBytes(res.tamanhoFinalBytes)}
                </span>
              )}
            </span>

            {res && <span>{res.tempoMs} ms</span>}

            {item.status === 'queued' && (
              <span className="font-sans text-[#a1a1aa]">Na fila</span>
            )}

            {item.status === 'processing' && (
              <span className="font-sans text-amber-400">
                {typeof item.progress === 'number' && item.progress > 0
                  ? `Processando ${item.progress}%`
                  : 'Processando…'}
              </span>
            )}

            {item.status === 'done' && res && !isLarger && (
              <span className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] font-medium text-emerald-400">
                -{diffPercent}%
              </span>
            )}

            {item.status === 'done' && res && isLarger && (
              <span className="rounded-full border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 font-mono text-[11px] font-medium text-amber-400">
                +{diffPercent}% maior
              </span>
            )}
          </div>

          {res?.extraNote && (
            <p className="mt-1 text-[11px] text-[#a1a1aa]">{res.extraNote}</p>
          )}

          {item.status === 'done' && res && isLarger && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {item.category === 'image' && (
                <button
                  type="button"
                  onClick={() =>
                    updateItemOverrides(
                      item.id,
                      { qualidade: Math.max(10, activeQuality - 20) },
                      true
                    )
                  }
                  className="rounded border border-[#27272a] bg-[#18181b] px-2 py-0.5 text-[11px] text-[#a1a1aa] transition-colors duration-150 ease-out hover:bg-[#27272a] hover:text-[#f4f4f5]"
                >
                  Reduzir qualidade
                </button>
              )}
              <button
                type="button"
                onClick={downloadOriginal}
                className="rounded border border-[#27272a] bg-[#18181b] px-2 py-0.5 text-[11px] text-[#a1a1aa] transition-colors duration-150 ease-out hover:bg-[#27272a] hover:text-[#f4f4f5]"
              >
                Manter original
              </button>
            </div>
          )}

          {item.status === 'error' && (
            <p className="mt-1 text-[11px] text-rose-400">
              {item.errorMessage ?? 'Erro ao processar arquivo'}
            </p>
          )}
        </div>

        {/* Actions */}
        <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-center">
          <button
            type="button"
            onClick={() => setShowOverrides((v) => !v)}
            title="Configuração individual"
            aria-label="Ajustar parâmetros individuais"
            className={`flex h-7 w-7 items-center justify-center rounded-md border transition-colors duration-150 ease-out ${
              showOverrides || hasOverrides
                ? 'border-[#f59e0b] bg-[#f59e0b] text-[#09090b]'
                : 'border-[#27272a] bg-[#18181b] text-[#a1a1aa] hover:bg-[#27272a] hover:text-[#f4f4f5]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>

          {canVisualCompare && (
            <button
              type="button"
              onClick={() => setCompareItemId(item.id)}
              title="Comparar Antes vs. Depois"
              className="inline-flex h-7 items-center gap-1.5 rounded-md border border-sky-500/30 bg-sky-500/10 px-2.5 text-xs font-medium text-sky-300 transition-colors duration-150 ease-out hover:bg-sky-500/20"
            >
              <Eye className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>Comparar</span>
            </button>
          )}

          {canPlayMedia && (
            <button
              type="button"
              onClick={() => setShowMediaPlayer((v) => !v)}
              title="Reproduzir prévia"
              className="inline-flex h-7 items-center gap-1 rounded-md border border-violet-500/30 bg-violet-500/10 px-2 text-xs font-medium text-violet-300 transition-colors duration-150 ease-out hover:bg-violet-500/20"
            >
              <Play className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span className="hidden md:inline">Prévia</span>
            </button>
          )}

          {item.status === 'done' && res && (
            <button
              type="button"
              onClick={() => downloadSingleItem(item)}
              title="Baixar arquivo"
              className="inline-flex h-7 items-center gap-1 rounded-md bg-[#f59e0b] px-2.5 text-xs font-semibold text-[#09090b] transition-colors duration-150 ease-out hover:bg-[#fbbf24]"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.85} />
              <span className="hidden md:inline">Baixar</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => removeItem(item.id)}
            title="Remover"
            aria-label={`Remover ${item.nomeOriginal}`}
            className="flex h-7 w-7 items-center justify-center rounded-md border border-transparent text-[#71717a] transition-colors duration-150 ease-out hover:border-[#27272a] hover:bg-[#18181b] hover:text-rose-400"
          >
            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {/* Inline Media Player */}
      {showMediaPlayer && res && canPlayMedia && (
        <div className="mt-3 rounded-md border border-[#27272a] bg-[#09090b] p-2.5">
          {res.formatoFinal === 'mp3' ? (
            <audio controls src={res.urlBlobSaida} className="w-full" />
          ) : (
            <video
              controls
              src={res.urlBlobSaida}
              className="max-h-72 w-full rounded bg-black"
            />
          )}
        </div>
      )}

      {/* Individual Item Overrides */}
      {showOverrides && (
        <div className="mt-3 flex flex-wrap items-end gap-4 border-t border-[#27272a] pt-3 text-xs">
          <div>
            <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-[#71717a]">
              Formato
            </label>
            <div className="flex flex-wrap gap-1">
              {allowedFormats.map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() =>
                    updateItemOverrides(item.id, { formatoSaida: fmt }, true)
                  }
                  className={`h-6 rounded border px-2 text-[11px] uppercase transition-colors duration-150 ease-out ${
                    activeFormat === fmt
                      ? 'border-[#f59e0b] bg-[#f59e0b] font-semibold text-[#09090b]'
                      : 'border-[#27272a] bg-[#18181b] font-medium text-[#a1a1aa] hover:bg-[#27272a] hover:text-[#f4f4f5]'
                  }`}
                >
                  {fmt === 'jpeg' ? 'JPG' : fmt}
                </button>
              ))}
            </div>
          </div>

          {activeFormat === 'mp4' && (
            <div>
              <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-[#71717a]">
                Codec
              </label>
              <div className="flex gap-1">
                {(['h264', 'h265'] as Mp4VideoCodec[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() =>
                      updateItemOverrides(item.id, { codecVideoMp4: c }, true)
                    }
                    className={`h-6 rounded border px-2 text-[11px] uppercase transition-colors duration-150 ease-out ${
                      activeMp4Codec === c
                        ? 'border-[#f59e0b] bg-[#f59e0b] font-semibold text-[#09090b]'
                        : 'border-[#27272a] bg-[#18181b] font-medium text-[#a1a1aa] hover:bg-[#27272a] hover:text-[#f4f4f5]'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}

          {(item.category === 'image' ||
            item.category === 'video' ||
            item.inputFormat === 'pdf') && (
            <>
              <div className="w-36">
                <div className="mb-1.5 flex justify-between text-[11px] text-[#71717a]">
                  <span className="uppercase tracking-wider">Qualidade</span>
                  <span className="font-mono tabular-nums text-[#f4f4f5]">
                    {activeQuality}%
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={100}
                  value={activeQuality}
                  onChange={(e) =>
                    updateItemOverrides(item.id, {
                      qualidade: sanitizeQuality(e.target.value),
                    })
                  }
                  style={{ '--range-progress': `${activeQuality}%` } as CSSProperties}
                  className="studio-range w-full"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-[#71717a]">
                  Largura (px)
                </label>
                <input
                  type="number"
                  min={16}
                  max={16384}
                  placeholder="Original"
                  value={activeMaxWidth ?? ''}
                  onChange={(e) =>
                    updateItemOverrides(item.id, {
                      larguraMaxima:
                        e.target.value === ''
                          ? null
                          : sanitizeMaxWidth(e.target.value),
                    })
                  }
                  className="no-spin h-6 w-20 rounded border border-[#27272a] bg-[#18181b] px-2 font-mono text-xs tabular-nums text-[#f4f4f5] placeholder:font-sans placeholder:text-[#71717a] focus:border-amber-500/60 focus:outline-none"
                />
              </div>
            </>
          )}

          {hasOverrides && (
            <button
              type="button"
              onClick={() => clearItemOverrides(item.id)}
              className="ml-auto h-6 rounded border border-[#27272a] bg-[#18181b] px-2 text-[11px] text-[#a1a1aa] transition-colors duration-150 ease-out hover:bg-[#27272a] hover:text-[#f4f4f5]"
            >
              Usar global
            </button>
          )}
        </div>
      )}
    </div>
  );
}
