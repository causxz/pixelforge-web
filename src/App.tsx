import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Archive,
  ArrowRightLeft,
  FileImage,
  FileOutput,
  FileText,
  Film,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  Music,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { AboutModal } from './components/AboutModal';
import { CompareModal } from './components/CompareModal';
import { Dropzone } from './components/Dropzone';
import { GuideModal } from './components/GuideModal';
import { ImageCard } from './components/ImageCard';
import { LgpdBanner } from './components/LgpdBanner';
import { PrivacyModal } from './components/PrivacyModal';
import { SettingsPanel, type SettingsTab } from './components/SettingsPanel';
import { LGPD_ACK_STORAGE_KEY, useQueueStore } from './store/useQueueStore';
import type { GlobalConfig } from './types';
import { formatBytes } from './utils/fileHelpers';
import { exportBatchAsZip } from './utils/zipExporter';

type ToolFamily = 'image' | 'doc' | 'media';

interface QuickToolCard {
  id: string;
  title: string;
  subtitle: string;
  family: ToolFamily;
  tab: SettingsTab;
  accept: string;
  getConfigPatch: (current: GlobalConfig) => Partial<GlobalConfig>;
  icon: typeof Sparkles;
}

const FAMILY_STYLES: Record<
  ToolFamily,
  { iconBox: string; cardHover: string }
> = {
  image: {
    iconBox: 'border-sky-500/20 bg-sky-500/10 text-sky-400',
    cardHover: 'hover:border-sky-500/35',
  },
  doc: {
    iconBox: 'border-rose-500/20 bg-rose-500/10 text-rose-400',
    cardHover: 'hover:border-rose-500/35',
  },
  media: {
    iconBox: 'border-violet-500/20 bg-violet-500/10 text-violet-400',
    cardHover: 'hover:border-violet-500/35',
  },
};

const QUICK_TOOLS: QuickToolCard[] = [
  {
    id: 'compress-image',
    title: 'Comprimir & Otimizar Imagem',
    subtitle: 'JPG, PNG, WebP, AVIF • Q:80',
    family: 'image',
    tab: 'image',
    accept: '.png,.jpg,.jpeg,.webp,.avif,.svg,.gif,.bmp,image/*',
    getConfigPatch: () => ({ formatoSaida: 'webp', qualidade: 80 }),
    icon: Sparkles,
  },
  {
    id: 'convert-webp-avif',
    title: 'Converter para WebP / AVIF',
    subtitle: 'Formatos modernos de alta compressão',
    family: 'image',
    tab: 'image',
    accept: '.png,.jpg,.jpeg,.webp,.avif,.svg,.gif,.bmp,image/*',
    getConfigPatch: () => ({ formatoSaida: 'avif' }),
    icon: ArrowRightLeft,
  },
  {
    id: 'resize-image',
    title: 'Redimensionar Imagem',
    subtitle: '1920px, 1280px, 800px sem upscale',
    family: 'image',
    tab: 'image',
    accept: '.png,.jpg,.jpeg,.webp,.avif,.svg,.gif,.bmp,image/*',
    getConfigPatch: (current) => ({
      larguraMaxima: current.larguraMaxima ?? 1920,
      naoAmpliarMenores: true,
    }),
    icon: Maximize2,
  },
  {
    id: 'images-to-pdf',
    title: 'Imagens para PDF',
    subtitle: 'Transforme JPG, PNG, WebP em .pdf',
    family: 'doc',
    tab: 'image',
    accept: '.png,.jpg,.jpeg,.webp,.avif,.svg,.gif,.bmp,image/*',
    getConfigPatch: () => ({ formatoSaida: 'pdf' }),
    icon: FileOutput,
  },
  {
    id: 'pdf-to-images',
    title: 'PDF para Imagens',
    subtitle: 'Páginas em PNG, JPG, WebP + .zip',
    family: 'doc',
    tab: 'document',
    accept: '.pdf,application/pdf',
    getConfigPatch: () => ({ formatoSaidaDocumento: 'png' }),
    icon: FileImage,
  },
  {
    id: 'convert-docs',
    title: 'Converter Documentos',
    subtitle: 'PDF, DOCX, XLSX e TXT',
    family: 'doc',
    tab: 'document',
    accept:
      '.pdf,.docx,.xlsx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/plain',
    getConfigPatch: () => ({ formatoSaidaDocumento: 'pdf' }),
    icon: FileText,
  },
  {
    id: 'convert-video',
    title: 'Converter & Comprimir Vídeo',
    subtitle: 'MP4 H.264/H.265, WebM VP9, GIF',
    family: 'media',
    tab: 'media',
    accept: '.mp4,.webm,.gif,video/mp4,video/webm,image/gif',
    getConfigPatch: () => ({ formatoSaidaMidia: 'mp4' }),
    icon: Film,
  },
  {
    id: 'extract-audio',
    title: 'Extrair & Converter Áudio',
    subtitle: 'MP4/WebM → MP3 • 128–320 kbps',
    family: 'media',
    tab: 'media',
    accept: '.mp3,.mp4,.webm,audio/mpeg,video/mp4,video/webm',
    getConfigPatch: () => ({ formatoSaidaMidia: 'mp3' }),
    icon: Music,
  },
];

export function App() {
  const items = useQueueStore((s) => s.items);
  const config = useQueueStore((s) => s.config);
  const alerts = useQueueStore((s) => s.alerts);
  const compareItemId = useQueueStore((s) => s.compareItemId);
  const addFiles = useQueueStore((s) => s.addFiles);
  const updateConfig = useQueueStore((s) => s.updateConfig);
  const clearAll = useQueueStore((s) => s.clearAll);
  const dismissAlert = useQueueStore((s) => s.dismissAlert);
  const setCompareItemId = useQueueStore((s) => s.setCompareItemId);
  const revokeAllUrls = useQueueStore((s) => s.revokeAllUrls);

  const [inspectorTab, setInspectorTab] = useState<SettingsTab>('image');
  const [aboutOpen, setAboutOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [lgpdBannerVisible, setLgpdBannerVisible] = useState(() => {
    try {
      return localStorage.getItem(LGPD_ACK_STORAGE_KEY) !== '1';
    } catch {
      return true;
    }
  });
  const [isExportingZip, setIsExportingZip] = useState(false);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const toolFileInputRef = useRef<HTMLInputElement>(null);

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

  const handleQuickToolClick = (tool: QuickToolCard) => {
    setInspectorTab(tool.tab);
    updateConfig(tool.getConfigPatch(config), true);
    if (toolFileInputRef.current) {
      toolFileInputRef.current.accept = tool.accept;
      toolFileInputRef.current.click();
    }
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-[#09090b] text-[#f4f4f5] lg:h-screen lg:overflow-hidden">
      {/* Hidden filtered file input for quick tool cards */}
      <input
        ref={toolFileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          const files = e.target.files ? Array.from(e.target.files) : [];
          if (files.length > 0) {
            void addFiles(files);
          }
          e.target.value = '';
        }}
      />

      {/* Compact Topbar (48px) */}
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-[#27272a] bg-[#121215] px-4">
        <div className="flex items-center gap-2.5">
          <img src="/icon.svg" alt="" className="h-5 w-5 rounded" />
          <span className="text-sm font-semibold tracking-tight text-[#f4f4f5]">
            PixelForge
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <div className="hidden items-center gap-2 pr-1 text-xs text-[#a1a1aa] md:flex">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isOnline ? 'bg-emerald-500' : 'bg-amber-400'
              }`}
            />
            <span>{isOnline ? 'Local • Offline pronto' : 'Local • Modo offline'}</span>
          </div>

          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="rounded-md px-2.5 py-1 text-xs font-medium text-[#a1a1aa] transition-colors duration-150 ease-out hover:bg-[#27272a] hover:text-[#f4f4f5]"
          >
            Como usar
          </button>

          <button
            type="button"
            onClick={() => setPrivacyOpen(true)}
            className="rounded-md px-2.5 py-1 text-xs font-medium text-[#a1a1aa] transition-colors duration-150 ease-out hover:bg-[#27272a] hover:text-[#f4f4f5]"
          >
            Privacidade
          </button>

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
        {/* Left/Center Main Canvas with subtle studio dot-grid */}
        <main className="studio-dot-grid flex min-w-0 flex-1 flex-col lg:overflow-y-auto">
          {/* Validation Alerts */}
          {alerts.length > 0 && (
            <div className="space-y-1.5 border-b border-[#27272a] bg-[#0c0c0e]/95 px-5 py-3">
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
            <div className="flex flex-1 items-center justify-center p-5 sm:p-8">
              <div className="mx-auto w-full max-w-4xl">
                {/* Compact Welcome Header */}
                <div className="mb-5 text-center">
                  <h1 className="text-lg font-semibold tracking-tight text-[#f4f4f5] sm:text-xl">
                    Todas as ferramentas de arquivo em um só lugar
                  </h1>
                  <p className="mt-1 text-xs text-[#a1a1aa] sm:text-sm">
                    Converta, comprima e redimensione localmente no navegador — sem limites de upload
                  </p>
                </div>

                {/* Universal Dropzone */}
                <Dropzone compact={false} onFilesAdded={addFiles} />

                {/* iLovePDF-style Clickable Quick Tools Hub */}
                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  {QUICK_TOOLS.map((tool) => {
                    const Icon = tool.icon;
                    const style = FAMILY_STYLES[tool.family];
                    return (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={() => handleQuickToolClick(tool)}
                        className={`group flex flex-col items-start rounded-xl border border-[#27272a] bg-[#121215]/95 p-3.5 text-left transition-colors duration-150 ease-out hover:bg-[#18181b] ${style.cardHover}`}
                      >
                        <div
                          className={`mb-2.5 flex h-8 w-8 items-center justify-center rounded-lg border ${style.iconBox}`}
                        >
                          <Icon className="h-4 w-4" strokeWidth={1.75} />
                        </div>
                        <span className="text-xs font-semibold leading-snug text-[#f4f4f5]">
                          {tool.title}
                        </span>
                        <span className="mt-1 text-[11px] leading-relaxed text-[#71717a]">
                          {tool.subtitle}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* 1-line Workflow Summary + Guide Link */}
                <div className="mt-5 flex flex-col items-center justify-center gap-1.5 text-center text-xs text-[#71717a]">
                  <p className="font-mono text-[11px] text-[#71717a]">
                    1. Envie → 2. Ajuste no Inspector → 3. Compare e baixe
                  </p>
                  <button
                    type="button"
                    onClick={() => setGuideOpen(true)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#a1a1aa] transition-colors duration-150 ease-out hover:text-amber-400"
                  >
                    <ImageIcon className="h-3.5 w-3.5" strokeWidth={1.5} />
                    <span>Ver guia completo e perguntas frequentes →</span>
                  </button>
                </div>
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
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-400" />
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
                        <span className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-emerald-400">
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
                      className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#f59e0b] px-3.5 text-xs font-semibold text-[#09090b] transition-colors duration-150 ease-out hover:bg-[#fbbf24] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {isExportingZip ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Archive className="h-3.5 w-3.5" strokeWidth={1.85} />
                      )}
                      Baixar Tudo (.ZIP)
                    </button>
                  </div>
                </div>

                {stats.activeCount > 0 && (
                  <div className="mt-2.5 h-0.5 w-full overflow-hidden rounded-full bg-[#27272a]">
                    <div
                      className="h-full bg-[#f59e0b] transition-all duration-150 ease-out"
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
          <SettingsPanel
            activeTab={inspectorTab}
            onTabChange={setInspectorTab}
          />
        </aside>
      </div>

      {/* First-visit LGPD Banner */}
      <LgpdBanner
        visible={lgpdBannerVisible}
        onAcknowledge={() => setLgpdBannerVisible(false)}
        onOpenPrivacy={() => setPrivacyOpen(true)}
      />

      {/* Compact Studio Footer */}
      <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[#27272a] bg-[#121215] px-4 py-2 text-[11px] text-[#71717a]">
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

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="transition-colors duration-150 ease-out hover:text-[#f4f4f5]"
          >
            Como usar
          </button>
          <span className="text-[#3f3f46]">·</span>
          <button
            type="button"
            onClick={() => setPrivacyOpen(true)}
            className="transition-colors duration-150 ease-out hover:text-[#f4f4f5]"
          >
            Privacidade (LGPD)
          </button>
        </div>
      </footer>

      {/* Modals */}
      <CompareModal
        item={compareItem}
        completedItems={stats.visualCompleted}
        onSelectItem={(id) => setCompareItemId(id)}
        onClose={() => setCompareItemId(null)}
      />

      <GuideModal
        isOpen={guideOpen}
        onClose={() => setGuideOpen(false)}
        onOpenPrivacy={() => setPrivacyOpen(true)}
      />

      <PrivacyModal
        isOpen={privacyOpen}
        onClose={() => setPrivacyOpen(false)}
        onPurged={() => setLgpdBannerVisible(true)}
      />

      <AboutModal isOpen={aboutOpen} onClose={() => setAboutOpen(false)} />
    </div>
  );
}

export default App;
