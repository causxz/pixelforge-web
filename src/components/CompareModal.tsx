import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, MoveHorizontal, X } from 'lucide-react';
import type { ImageItem } from '../types';
import { formatBytes, getOutputFileName } from '../utils/fileHelpers';
import { downloadSingleItem } from '../utils/zipExporter';

interface CompareModalProps {
  item: ImageItem | null;
  completedItems: ImageItem[];
  onSelectItem: (id: string) => void;
  onClose: () => void;
}

type ZoomMode = 'fit' | '100' | '200';

export function CompareModal({
  item,
  completedItems,
  onSelectItem,
  onClose,
}: CompareModalProps) {
  const [sliderPercent, setSliderPercent] = useState(50);
  const [zoom, setZoom] = useState<ZoomMode>('fit');
  const [isDragging, setIsDragging] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);

  const currentIndex = item
    ? completedItems.findIndex((candidate) => candidate.id === item.id)
    : -1;
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex >= 0 && currentIndex < completedItems.length - 1;

  const goPrev = useCallback(() => {
    if (hasPrev) {
      onSelectItem(completedItems[currentIndex - 1].id);
    }
  }, [completedItems, currentIndex, hasPrev, onSelectItem]);

  const goNext = useCallback(() => {
    if (hasNext) {
      onSelectItem(completedItems[currentIndex + 1].id);
    }
  }, [completedItems, currentIndex, hasNext, onSelectItem]);

  useEffect(() => {
    if (!item) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft') {
        goPrev();
      } else if (e.key === 'ArrowRight') {
        goNext();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [goNext, goPrev, item, onClose]);

  const updateSliderFromClientX = useCallback((clientX: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = ((clientX - rect.left) / rect.width) * 100;
    setSliderPercent(Math.min(100, Math.max(0, ratio)));
  }, []);

  if (!item || !item.resultado) return null;

  const res = item.resultado;
  const isLarger = res.tamanhoFinalBytes > item.tamanhoOriginalBytes;
  const diffPercent = Math.abs(res.economiaPercentual).toFixed(1).replace('.', ',');
  const zoomScale = zoom === '100' ? 1 : zoom === '200' ? 2 : null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#09090b]/95 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Comparador visual de ${item.nomeOriginal}`}
    >
      {/* Top Bar */}
      <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-[#27272a] bg-[#121215] px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <h2 className="truncate text-xs font-medium text-[#f4f4f5] sm:text-sm">
            {getOutputFileName(item.nomeOriginal, res.formatoFinal)}
          </h2>
          {completedItems.length > 1 && (
            <span className="shrink-0 rounded border border-[#27272a] bg-[#18181b] px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-[#a1a1aa]">
              {currentIndex + 1}/{completedItems.length}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Zoom selector */}
          <div className="flex items-center rounded-md border border-[#27272a] bg-[#18181b] p-0.5 text-xs">
            {(['fit', '100', '200'] as ZoomMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setZoom(mode)}
                className={`rounded px-2 py-0.5 font-mono text-[11px] transition-colors duration-150 ease-out ${
                  zoom === mode
                    ? 'bg-[#fafafa] font-medium text-[#09090b]'
                    : 'text-[#a1a1aa] hover:text-[#f4f4f5]'
                }`}
              >
                {mode === 'fit' ? 'Ajustar' : `${mode}%`}
              </button>
            ))}
          </div>

          {completedItems.length > 1 && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={goPrev}
                disabled={!hasPrev}
                className="flex h-7 w-7 items-center justify-center rounded-md border border-[#27272a] bg-[#18181b] text-[#d4d4d8] transition-colors duration-150 ease-out hover:bg-[#27272a] disabled:opacity-35"
                aria-label="Imagem anterior"
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
              </button>
              <button
                type="button"
                onClick={goNext}
                disabled={!hasNext}
                className="flex h-7 w-7 items-center justify-center rounded-md border border-[#27272a] bg-[#18181b] text-[#d4d4d8] transition-colors duration-150 ease-out hover:bg-[#27272a] disabled:opacity-35"
                aria-label="Próxima imagem"
              >
                <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => downloadSingleItem(item)}
            className="inline-flex h-7 items-center gap-1.5 rounded-md bg-[#fafafa] px-2.5 text-xs font-medium text-[#09090b] transition-colors duration-150 ease-out hover:bg-zinc-200"
          >
            <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span className="hidden sm:inline">Baixar</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-md border border-[#27272a] bg-[#18181b] text-[#a1a1aa] transition-colors duration-150 ease-out hover:bg-[#27272a] hover:text-[#f4f4f5]"
            aria-label="Fechar comparador"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {/* Viewport */}
      <div className="relative flex flex-1 items-center justify-center overflow-auto p-4 sm:p-6">
        <div
          ref={stageRef}
          onPointerDown={(e) => {
            setIsDragging(true);
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            updateSliderFromClientX(e.clientX);
          }}
          onPointerMove={(e) => {
            if (!isDragging) return;
            updateSliderFromClientX(e.clientX);
          }}
          onPointerUp={() => setIsDragging(false)}
          onPointerCancel={() => setIsDragging(false)}
          className="checkerboard-bg relative cursor-ew-resize select-none overflow-hidden rounded-lg border border-[#27272a] touch-none"
          style={
            zoomScale === null
              ? {
                  width: 'min(92vw, 1100px)',
                  height: 'min(72vh, 740px)',
                }
              : {
                  width: `${Math.max(item.larguraOriginal, res.larguraFinal) * zoomScale}px`,
                  height: `${Math.max(item.alturaOriginal, res.alturaFinal) * zoomScale}px`,
                  flexShrink: 0,
                }
          }
        >
          {/* After (Optimized) */}
          <img
            src={res.urlBlobSaida}
            alt="Versão otimizada"
            draggable={false}
            className={`pointer-events-none h-full w-full ${
              zoomScale === null ? 'object-contain' : 'object-fill'
            }`}
          />

          {/* Before (Original) */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{ clipPath: `inset(0 ${100 - sliderPercent}% 0 0)` }}
          >
            <img
              src={item.urlPreviewOriginal}
              alt="Versão original"
              draggable={false}
              className={`h-full w-full ${
                zoomScale === null ? 'object-contain' : 'object-fill'
              }`}
            />
          </div>

          {/* Labels */}
          <span className="pointer-events-none absolute left-3 top-3 rounded border border-[#27272a] bg-[#09090b]/85 px-2 py-0.5 font-mono text-[11px] text-[#f4f4f5]">
            Original · {item.inputFormat.toUpperCase()}
          </span>
          <span className="pointer-events-none absolute right-3 top-3 rounded border border-[#27272a] bg-[#09090b]/85 px-2 py-0.5 font-mono text-[11px] text-[#f4f4f5]">
            Saída · {res.formatoFinal.toUpperCase()}
          </span>

          {/* Crisp white divider */}
          <div
            className="pointer-events-none absolute inset-y-0 w-px bg-[#fafafa]"
            style={{ left: `${sliderPercent}%` }}
          >
            <div className="absolute left-1/2 top-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[#09090b] bg-[#fafafa] text-[#09090b]">
              <MoveHorizontal className="h-4 w-4" strokeWidth={1.75} />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom metrics bar */}
      <div className="flex h-10 shrink-0 flex-wrap items-center justify-center gap-6 border-t border-[#27272a] bg-[#121215] px-4 font-mono text-xs tabular-nums">
        <div className="text-[#a1a1aa]">
          <span className="text-[#71717a]">Original </span>
          <span className="text-[#f4f4f5]">{formatBytes(item.tamanhoOriginalBytes)}</span>
          <span className="text-[#71717a]">
            {' '}
            ({item.larguraOriginal}×{item.alturaOriginal})
          </span>
        </div>

        <div className="text-[#a1a1aa]">
          <span className="text-[#71717a]">Otimizada </span>
          <span className="text-[#f4f4f5]">{formatBytes(res.tamanhoFinalBytes)}</span>
          <span className="text-[#71717a]">
            {' '}
            ({res.larguraFinal}×{res.alturaFinal})
          </span>
        </div>

        <span className={isLarger ? 'text-amber-400' : 'text-emerald-400'}>
          {isLarger ? `+${diffPercent}%` : `-${diffPercent}%`}
        </span>
      </div>
    </div>
  );
}
