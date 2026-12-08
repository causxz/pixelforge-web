import { useEffect, useState } from 'react';
import { ChevronDown, X } from 'lucide-react';

interface GuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenPrivacy: () => void;
}

type GuideTab = 'quick' | 'images' | 'media' | 'docs' | 'faq';

const QUICK_STEPS = [
  {
    num: '01',
    title: 'Envie seus arquivos',
    desc: 'Arraste um ou mais arquivos para qualquer lugar da janela, clique na área central para selecionar ou cole direto da área de transferência com Ctrl+V.',
  },
  {
    num: '02',
    title: 'Configure no painel Inspector',
    desc: 'À direita, escolha a aba da categoria (Imagens, Áudio/Vídeo ou Documentos), defina o formato de saída, ajuste a qualidade (80% padrão) e, se desejar, uma Largura Máxima.',
  },
  {
    num: '03',
    title: 'Personalize ou compare',
    desc: 'Use o ícone de ajustes em qualquer arquivo para aplicar formato/qualidade individual, ou clique em Comparar para arrastar o divisor Antes vs. Depois com zoom.',
  },
  {
    num: '04',
    title: 'Baixe um a um ou em .ZIP',
    desc: 'Clique em Baixar no card desejado ou em Baixar Tudo (.ZIP) na barra superior. Tudo é gerado instantaneamente na memória local.',
  },
];

const FAQ_ITEMS = [
  {
    q: 'Meus arquivos são enviados para algum servidor?',
    a: 'Não. Todo o processamento (decodificação, redimensionamento e compressão) acontece exclusivamente no seu navegador via WebAssembly e Web Workers. Seus arquivos nunca saem do seu dispositivo.',
  },
  {
    q: 'O PixelForge funciona sem internet?',
    a: 'Sim. Após o primeiro acesso, o Service Worker armazena a interface e os módulos .wasm em cache local (PWA), permitindo converter e comprimir arquivos mesmo offline.',
  },
  {
    q: 'Qual é o tamanho máximo por arquivo?',
    a: 'Até 50 MB por arquivo para imagens e documentos, e até 250 MB para arquivos de áudio e vídeo, protegendo a memória RAM do navegador.',
  },
  {
    q: 'Por que uma imagem otimizada ficou maior (+X%) que a original?',
    a: 'Isso acontece quando o arquivo original já estava muito comprimido ou quando você converte de um formato compacto (ex.: JPG) para um formato sem perdas (ex.: PNG). Use o botão "Reduzir qualidade" no card ou mantenha o arquivo original.',
  },
  {
    q: 'Como apagar minhas preferências e dados locais (LGPD)?',
    a: 'Você pode apagar todas as preferências salvas em localStorage, presets personalizados, fila e cache offline a qualquer momento na janela de Privacidade (LGPD).',
    hasPrivacyLink: true,
  },
];

export function GuideModal({ isOpen, onClose, onOpenPrivacy }: GuideModalProps) {
  const [activeTab, setActiveTab] = useState<GuideTab>('quick');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#09090b]/80 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-modal-title"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-[#27272a] bg-[#121215]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-[#27272a] px-5 py-3.5">
          <div>
            <h2 id="guide-modal-title" className="text-sm font-semibold text-[#f4f4f5]">
              Como usar o PixelForge
            </h2>
            <p className="mt-0.5 text-xs text-[#71717a]">
              Guia rápido de conversão, compressão e redimensionamento local
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-md text-[#a1a1aa] transition-colors duration-150 ease-out hover:bg-[#27272a] hover:text-[#f4f4f5]"
            aria-label="Fechar guia"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        {/* Segmented Tabs */}
        <div className="shrink-0 border-b border-[#27272a] bg-[#0c0c0e] px-5 py-2.5">
          <div className="grid grid-cols-2 gap-1 rounded-md border border-[#27272a] bg-[#18181b] p-0.5 text-xs sm:grid-cols-5">
            {(
              [
                { id: 'quick', label: 'Início Rápido' },
                { id: 'images', label: 'Imagens' },
                { id: 'media', label: 'Áudio & Vídeo' },
                { id: 'docs', label: 'Documentos' },
                { id: 'faq', label: 'FAQ' },
              ] as { id: GuideTab; label: string }[]
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`rounded py-1.5 text-center transition-colors duration-150 ease-out ${
                    active
                      ? 'bg-[#27272a] font-medium text-[#fafafa]'
                      : 'text-[#a1a1aa] hover:text-[#f4f4f5]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 text-xs leading-relaxed text-[#a1a1aa]">
          {activeTab === 'quick' && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                {QUICK_STEPS.map((step) => (
                  <div
                    key={step.num}
                    className="rounded-lg border border-[#27272a] bg-[#18181b] p-4"
                  >
                    <div className="mb-2 flex items-center gap-2">
                      <span className="inline-flex h-5 w-7 items-center justify-center rounded bg-[#fafafa] font-mono text-[11px] font-semibold tabular-nums text-[#09090b]">
                        {step.num}
                      </span>
                      <h3 className="text-xs font-semibold text-[#f4f4f5]">{step.title}</h3>
                    </div>
                    <p className="text-xs text-[#a1a1aa]">{step.desc}</p>
                  </div>
                ))}
              </div>

              <div className="rounded-lg border border-[#27272a] bg-[#18181b] p-3.5">
                <div className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-[#71717a]">
                  Dica de Produtividade
                </div>
                <p>
                  Alterar a qualidade ou largura máxima no Inspector reprocessa automaticamente toda
                  a fila (exceto itens que você personalizou individualmente). Use{' '}
                  <kbd className="rounded border border-[#27272a] bg-[#121215] px-1.5 py-0.5 font-mono text-[11px] text-[#f4f4f5]">
                    Ctrl+V
                  </kbd>{' '}
                  após tirar um print para comprimir na hora.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'images' && (
            <div className="space-y-3">
              <div className="rounded-lg border border-[#27272a] bg-[#18181b] p-4">
                <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-[#71717a]">
                  Qual formato escolher?
                </div>
                <ul className="space-y-1.5">
                  <li>
                    <strong className="font-mono text-[#f4f4f5]">WebP</strong> — Melhor equilíbrio
                    geral para sites (25–50% menor que JPEG, suporta transparência).
                  </li>
                  <li>
                    <strong className="font-mono text-[#f4f4f5]">AVIF</strong> — Compressão máxima
                    moderna; ideal para reduzir peso de banners e fotos de alta resolução.
                  </li>
                  <li>
                    <strong className="font-mono text-[#f4f4f5]">JPEG</strong> — Compatibilidade
                    universal. Imagens transparentes recebem a cor de fundo definida em{' '}
                    <span className="text-[#f4f4f5]">Fundo JPEG</span> (<code className="font-mono">#FFFFFF</code> padrão).
                  </li>
                  <li>
                    <strong className="font-mono text-[#f4f4f5]">PNG</strong> — Gráficos, ícones e
                    screenshots. Qualidade <code className="font-mono text-[#f4f4f5]">100%</code>{' '}
                    aplica compressão lossless pura; abaixo de <code className="font-mono text-[#f4f4f5]">100%</code>{' '}
                    aplica quantização inteligente de paleta + OxiPNG.
                  </li>
                  <li>
                    <strong className="font-mono text-[#f4f4f5]">SVG / GIF / PDF</strong> — Entradas
                    SVG podem ser minificadas (<code className="font-mono">SVG → SVG</code>) ou
                    rasterizadas; imagens raster podem ser convertidas em GIF ou incorporadas em PDF.
                  </li>
                </ul>
              </div>

              <div className="rounded-lg border border-[#27272a] bg-[#18181b] p-4">
                <div className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-[#71717a]">
                  Redimensionamento por Largura Máxima
                </div>
                <p>
                  Ao definir <code className="font-mono text-[#f4f4f5]">1920 px</code>, uma foto{' '}
                  <span className="font-mono text-[#f4f4f5]">4000×3000</span> é reduzida
                  proporcionalmente (Lanczos3) para{' '}
                  <span className="font-mono text-[#f4f4f5]">1920×1440</span>. Com{' '}
                  <strong className="text-[#f4f4f5]">Não ampliar menores</strong> ativado, uma
                  imagem <span className="font-mono text-[#f4f4f5]">800×600</span> não é esticada.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'media' && (
            <div className="space-y-3">
              <div className="rounded-lg border border-[#27272a] bg-[#18181b] p-4">
                <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-[#71717a]">
                  Conversão de Áudio &amp; Vídeo (FFmpeg Wasm)
                </div>
                <ul className="space-y-1.5">
                  <li>
                    <strong className="font-mono text-[#f4f4f5]">MP4 (H.264 / H.265):</strong>{' '}
                    H.264 é o padrão rápido e universal para redes sociais e mobile; H.265 gera
                    arquivos menores, porém é bem mais lento em CPU no navegador.
                  </li>
                  <li>
                    <strong className="font-mono text-[#f4f4f5]">WebM (VP9):</strong> streaming web
                    otimizado com áudio Opus.
                  </li>
                  <li>
                    <strong className="font-mono text-[#f4f4f5]">MP3:</strong> extrai o áudio de
                    vídeos MP4/WebM ou recodifica áudios MP3 em{' '}
                    <span className="font-mono text-[#f4f4f5]">128k–320k</span>.
                  </li>
                  <li>
                    <strong className="font-mono text-[#f4f4f5]">GIF animado:</strong> converte
                    vídeos em GIF otimizado com paleta adaptativa.
                  </li>
                </ul>
              </div>

              <div className="rounded-lg border border-[#27272a] bg-[#18181b] p-4">
                <p>
                  Após concluir o processamento, clique em <strong className="text-[#f4f4f5]">Prévia</strong>{' '}
                  no card para ouvir o áudio ou assistir ao vídeo diretamente antes de baixar. Limite
                  seguro por arquivo de mídia: <span className="font-mono text-[#f4f4f5]">250 MB</span>.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'docs' && (
            <div className="space-y-3">
              <div className="rounded-lg border border-[#27272a] bg-[#18181b] p-4">
                <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-[#71717a]">
                  Conversões de Documentos Suportadas
                </div>
                <ul className="space-y-1.5">
                  <li>
                    <strong className="font-mono text-[#f4f4f5]">PDF → Imagens:</strong> renderiza
                    cada página para PNG, WebP, JPEG ou AVIF. Documentos com múltiplas páginas são
                    empacotados automaticamente em um arquivo <code className="font-mono">.zip</code>.
                  </li>
                  <li>
                    <strong className="font-mono text-[#f4f4f5]">PDF → TXT / DOCX:</strong> extrai o
                    texto das páginas para edição rápida.
                  </li>
                  <li>
                    <strong className="font-mono text-[#f4f4f5]">DOCX / XLSX / TXT ↔ PDF:</strong>{' '}
                    converte textos e tabelas localmente sem enviar documentos confidenciais para a
                    nuvem.
                  </li>
                  <li>
                    <strong className="font-mono text-[#f4f4f5]">TXT → XLSX:</strong> detecta
                    separadores (<code className="font-mono">;</code>, <code className="font-mono">,</code>{' '}
                    ou tabulação) e gera planilha Excel estruturada.
                  </li>
                </ul>
              </div>
            </div>
          )}

          {activeTab === 'faq' && (
            <div className="space-y-2">
              {FAQ_ITEMS.map((item, idx) => {
                const open = openFaqIdx === idx;
                return (
                  <div
                    key={item.q}
                    className="rounded-lg border border-[#27272a] bg-[#18181b]"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(open ? null : idx)}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs font-medium text-[#f4f4f5]"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-[#71717a] transition-transform duration-150 ease-out ${
                          open ? 'rotate-180' : ''
                        }`}
                        strokeWidth={1.5}
                      />
                    </button>
                    {open && (
                      <div className="border-t border-[#27272a] px-4 py-3 text-xs text-[#a1a1aa]">
                        <p>{item.a}</p>
                        {item.hasPrivacyLink && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenPrivacy();
                            }}
                            className="mt-2.5 inline-flex h-7 items-center rounded-md bg-[#fafafa] px-2.5 text-xs font-medium text-[#09090b] transition-colors duration-150 ease-out hover:bg-zinc-200"
                          >
                            Abrir Privacidade (LGPD)
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
