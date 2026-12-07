import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Archive, Loader2, Trash2, X } from 'lucide-react';
import { AboutModal } from './components/AboutModal';
import { CompareModal } from './components/CompareModal';
import { Dropzone } from './components/Dropzone';
import { ImageCard } from './components/ImageCard';
import { SettingsPanel } from './components/SettingsPanel';
import { useQueueStore } from './store/useQueueStore';
import { formatBytes } from './utils/fileHelpers';
import { exportBatchAsZip } from './utils/zipExporter';

export function App() {
  const items = useQueueStore((s) => s.items);
  const config = useQueueStore((s) => s.config);
  const alerts = useQueueStore((s) => s.alerts);
  const compareItemId = useQueueStore((s) => s.compareItemId);
  const addFiles = useQueueStore((s) => s.addFiles);
  const clearAll = useQueueStore((s) => s.clearAll);
  const dismissAlert = useQueueStore((s) => s.dismissAlert);
  const setCompareItemId = useQueueStore((s) => s.setCompareItemId);
  const revokeAllUrls = useQueueStore((s) => s.revokeAllUrls);

  const [aboutOpen, setAboutOpen] = useState(false);
  const [isExportingZip, setIsExportingZip] = useState(false);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const handleBeforeUnload = () => {
      revokeAllUrls();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [revokeAllUrls]);

  const stats = useMemo(() => {
    const total = items.length;
    const completed = items.filter((i) => i.status === 'done' && i.resultado);
    const visualCompleted = completed.filter(
      (i) =>
        i.category === 'image' &&
        !i.resultado?.outputFileName &&
        ['avif', 'webp', 'jpeg', 'png', 'gif', 'svg'].includes(
          i.resultado!.formatoFinal
        )
    );
    const activeCount = items.filter(
      (i) => i.status === 'queued' || i.status === 'processing'
    ).length;
    const errorCount = items.filter((i) => i.status === 'error').length;

    const totalOrigBytes = completed.reduce(
      (acc, i) => acc + i.tamanhoOriginalBytes,
      0
    );
    const totalOutBytes = completed.reduce(
      (acc, i) => acc + (i.resultado?.tamanhoFinalBytes ?? 0),
      0
    );
    const savedBytes = totalOrigBytes - totalOutBytes;
    const savedPercent =
      totalOrigBytes > 0 ? (savedBytes / totalOrigBytes) * 100 : 0;

    return {
      total,
      completed,
      visualCompleted,
      completedCount: completed.length,
      activeCount,
      errorCount,
      savedBytes,
      savedPercent,
    };
  }, [items]);

  const compareItem = useMemo(
    () => items.find((i) => i.id === compareItemId) ?? null,
    [compareItemId, items]
  );

  const handleDownloadZip = async () => {
    if (stats.completedCount === 0 || isExportingZip) return;
    setIsExportingZip(true);
    try {
      await exportBatchAsZip(items);
    } finally {
      setIsExportingZip(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-[#09090b] text-[#f4f4f5] lg:h-screen lg:overflow-hidden">
      {/* Compact Topbar (48px) */}
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-[#27272a] bg-[#121215] px-4">
        <div className="flex items-center gap-2.5">
          <img src="/icon.svg" alt="" className="h-5 w-5 rounded" />
          <span className="text-sm font-semibold tracking-tight text-[#f4f4f5]">
            PixelForge
          </span>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden items-center gap-2 text-xs text-[#a1a1aa] sm:flex">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isOnline ? 'bg-emerald-500' : 'bg-amber-400'
              }`}
            />
            <span>{isOnline ? 'Local • Offline pronto' : 'Local • Modo offline'}</span>
          </div>

          <button
            type="button"
            onClick={() => setAboutOpen(true)}
            className="rounded-md px-2.5 py-1 text-xs font-medium text-[#a1a1aa] transition-colors duration-150 ease-out hover:bg-[#27272a] hover:text-[#f4f4f5]"
          >
            Sobre
          </button>
        </div>
      </header>

      {/* Studio Split: Main Canvas + Fixed Right Inspector */}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Left/Center Main Canvas */}
        <main className="flex min-w-0 flex-1 flex-col bg-[#09090b] lg:overflow-y-auto">
          {/* Validation Alerts */}
          {alerts.length > 0 && (
            <div className="space-y-1.5 border-b border-[#27272a] bg-[#0c0c0e] px-5 py-3">
              {alerts.map((alert) => (
                <div
                  key={alert.id}
                  className="flex items-center justify-between gap-3 rounded-md border border-rose-500/25 bg-rose-950/20 px-3 py-2 text-xs text-rose-300"
                >
                  <div className="flex items-center gap-2">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                    <span>{alert.message}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => dismissAlert(alert.id)}
                    className="rounded p-0.5 text-rose-300/80 transition-colors duration-150 ease-out hover:bg-rose-500/15 hover:text-rose-200"
                    aria-label="Fechar aviso"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {items.length === 0 ? (
            <div className="flex flex-1 items-center justify-center p-6 sm:p-10">
              <div className="w-full max-w-xl">
                <Dropzone compact={false} onFilesAdded={addFiles} />
              </div>
            </div>
          ) : (
            <>
              {/* Sticky Batch Bar */}
              <div className="sticky top-0 z-20 border-b border-[#27272a] bg-[#09090b]/95 px-5 py-3 backdrop-blur-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-xs">
                    {stats.activeCount > 0 ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#f4f4f5]" />
                        <span className="font-mono tabular-nums text-[#a1a1aa]">
                          Processando {stats.completedCount + stats.errorCount}/
                          {stats.total}…
                        </span>
                      </>
                    ) : stats.completedCount > 0 && stats.savedBytes >= 0 ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        <span className="font-mono tabular-nums text-[#f4f4f5]">
                          {stats.completedCount}{' '}
                          {stats.completedCount === 1 ? 'arquivo' : 'arquivos'}
                        </span>
                        <span className="text-[#71717a]">·</span>
                        <span className="font-mono tabular-nums text-emerald-400">
                          -{stats.savedPercent.toFixed(0)}%
                        </span>
                        <span className="text-[#71717a]">·</span>
                        <span className="font-mono tabular-nums text-[#a1a1aa]">
                          {formatBytes(stats.savedBytes)} economizados (Q:{config.qualidade})
                        </span>
                      </div>
                    ) : (
                      <span className="font-mono tabular-nums text-[#a1a1aa]">
                        {stats.total} {stats.total === 1 ? 'item' : 'itens'} na fila
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={clearAll}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#27272a] bg-[#18181b] px-3 text-xs font-medium text-[#a1a1aa] transition-colors duration-150 ease-out hover:bg-[#27272a] hover:text-[#f4f4f5]"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                      Limpar
                    </button>

                    <button
                      type="button"
                      disabled={stats.completedCount === 0 || isExportingZip}
                      onClick={handleDownloadZip}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#fafafa] px-3.5 text-xs font-medium text-[#09090b] transition-colors duration-150 ease-out hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {isExportingZip ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Archive className="h-3.5 w-3.5" strokeWidth={1.75} />
                      )}
                      Baixar Tudo (.ZIP)
                    </button>
                  </div>
                </div>

                {stats.activeCount > 0 && (
                  <div className="mt-2.5 h-0.5 w-full overflow-hidden rounded-full bg-[#27272a]">
                    <div
                      className="h-full bg-[#fafafa] transition-all duration-150 ease-out"
                      style={{
                        width: `${Math.round(
                          ((stats.completedCount + stats.errorCount) / stats.total) * 100
                        )}%`,
                      }}
                    />
                  </div>
                )}
              </div>

              {/* Queue Area */}
              <div className="space-y-2.5 px-5 py-4">
                <Dropzone compact={true} onFilesAdded={addFiles} />
                <div className="space-y-2">
                  {items.map((item) => (
                    <ImageCard key={item.id} item={item} />
                  ))}
                </div>
              </div>
            </>
          )}
        </main>

        {/* Fixed Right Inspector Panel (332px) */}
        <aside className="w-full border-t border-[#27272a] bg-[#121215] lg:w-[332px] lg:shrink-0 lg:overflow-y-auto lg:border-l lg:border-t-0">
          <SettingsPanel />
        </aside>
      </div>

      {/* Compact Studio Footer */}
      <footer className="flex shrink-0 items-center justify-center border-t border-[#27272a] bg-[#121215] px-4 py-2 text-[11px] text-[#71717a]">
        <span>
          Desenvolvido por{' '}
          <a
            href="https://cauavitorio-dev.vercel.app/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[#a1a1aa] underline decoration-[#3f3f46] underline-offset-2 transition-colors duration-150 ease-out hover:text-[#f4f4f5] hover:decoration-[#f4f4f5]"
          >
            Cauã Vitório
          </a>
        </span>
      </footer>

      {/* Modals */}
      <CompareModal
        item={compareItem}
        completedItems={stats.visualCompleted}
        onSelectItem={(id) => setCompareItemId(id)}
        onClose={() => setCompareItemId(null)}
      />

      <AboutModal isOpen={aboutOpen} onClose={() => setAboutOpen(false)} />
    </div>
  );
}

export default App;
