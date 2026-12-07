import { X } from 'lucide-react';

interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AboutModal({ isOpen, onClose }: AboutModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#09090b]/80 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-modal-title"
      onClick={onClose}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-[#27272a] bg-[#121215] p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b border-[#27272a] pb-3">
          <div>
            <h2 id="about-modal-title" className="text-sm font-semibold text-[#f4f4f5]">
              PixelForge · Arquitetura & Privacidade
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-md text-[#a1a1aa] transition-colors duration-150 ease-out hover:bg-[#27272a] hover:text-[#f4f4f5]"
            aria-label="Fechar modal"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="space-y-4 text-xs leading-relaxed text-[#a1a1aa]">
          <div className="rounded-lg border border-[#27272a] bg-[#18181b] p-3.5">
            <div className="flex items-center gap-2 font-medium text-[#f4f4f5]">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span>Processamento 100% Local (Zero Upload)</span>
            </div>
            <p className="mt-1.5">
              Nenhum arquivo deixa o seu dispositivo. Toda decodificação, redimensionamento e
              codificação executa na memória do navegador via WebAssembly e Web Workers, inclusive
              offline após o primeiro carregamento (PWA).
            </p>
          </div>

          <div className="space-y-2 rounded-lg border border-[#27272a] bg-[#18181b] p-3.5">
            <div className="text-[11px] font-medium uppercase tracking-wider text-[#71717a]">
              Formatos Suportados
            </div>
            <p>
              <strong className="text-[#f4f4f5]">Imagens:</strong> JPG/JPEG, PNG, WebP, AVIF, SVG
              (minificação e rasterização), GIF e BMP até{' '}
              <span className="font-mono text-[#f4f4f5]">50 MB</span>.
            </p>
            <p>
              <strong className="text-[#f4f4f5]">Áudio &amp; Vídeo (FFmpeg Wasm):</strong> MP3,
              MP4 (H.264 / H.265), WebM (VP9) e GIF animado até{' '}
              <span className="font-mono text-[#f4f4f5]">250 MB</span>.
            </p>
            <p>
              <strong className="text-[#f4f4f5]">Documentos:</strong> PDF, DOCX, XLSX e TXT (texto,
              tabelas e exportação de páginas PDF para imagens em .ZIP).
            </p>
            <p className="text-[#71717a]">
              Limitações client-side: codificação WebM AV1 (usamos VP9), vetorização de fotos para
              SVG e reprodução visual exata de layouts Office→PDF.
            </p>
          </div>

          <div className="rounded-lg border border-[#27272a] bg-[#18181b] p-3.5">
            <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-[#71717a]">
              Atalhos
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="flex items-center justify-between rounded border border-[#27272a] bg-[#121215] px-2.5 py-1.5">
                <span>Colar</span>
                <kbd className="font-mono text-[11px] text-[#f4f4f5]">Ctrl+V</kbd>
              </div>
              <div className="flex items-center justify-between rounded border border-[#27272a] bg-[#121215] px-2.5 py-1.5">
                <span>Fechar</span>
                <kbd className="font-mono text-[11px] text-[#f4f4f5]">Esc</kbd>
              </div>
              <div className="flex items-center justify-between rounded border border-[#27272a] bg-[#121215] px-2.5 py-1.5">
                <span>Navegar</span>
                <kbd className="font-mono text-[11px] text-[#f4f4f5]">← / →</kbd>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
