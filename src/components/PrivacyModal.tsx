import { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import {
  CONFIG_STORAGE_KEY,
  LGPD_ACK_STORAGE_KEY,
  PRESETS_STORAGE_KEY,
  useQueueStore,
} from '../store/useQueueStore';

interface PrivacyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPurged?: () => void;
}

export function PrivacyModal({ isOpen, onClose, onPurged }: PrivacyModalProps) {
  const purgeAllLocalData = useQueueStore((s) => s.purgeAllLocalData);
  const [isPurging, setIsPurging] = useState(false);
  const [purgedNotice, setPurgedNotice] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setPurgedNotice(false);
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handlePurge = async () => {
    setIsPurging(true);
    try {
      await purgeAllLocalData();
      setPurgedNotice(true);
      onPurged?.();
    } finally {
      setIsPurging(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#09090b]/80 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-modal-title"
      onClick={onClose}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[#27272a] bg-[#121215] p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b border-[#27272a] pb-3">
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            <h2 id="privacy-modal-title" className="text-sm font-semibold text-[#f4f4f5]">
              Privacidade &amp; Conformidade LGPD (Lei nº 13.709/2018)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-md text-[#a1a1aa] transition-colors duration-150 ease-out hover:bg-[#27272a] hover:text-[#f4f4f5]"
            aria-label="Fechar política de privacidade"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="space-y-4 text-xs leading-relaxed text-[#a1a1aa]">
          {/* Privacidade por Design */}
          <div className="rounded-lg border border-[#27272a] bg-[#18181b] p-3.5">
            <div className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-[#71717a]">
              1. Privacidade por Design (Art. 6º e Art. 46 da LGPD)
            </div>
            <p>
              O <strong className="text-[#f4f4f5]">PixelForge</strong> opera integralmente no seu
              navegador (<span className="font-mono text-[#f4f4f5]">100% client-side</span>) via
              WebAssembly e Web Workers. Nenhum arquivo enviado para conversão (imagens, áudios,
              vídeos ou documentos) ou dado pessoal é transmitido, coletado ou armazenado em
              servidores externos.
            </p>
            <p className="mt-2">
              <strong className="text-[#f4f4f5]">Zero cookies e zero rastreamento:</strong> não
              utilizamos cookies publicitários, analytics de terceiros, fingerprinting ou cadastro
              de usuários.
            </p>
          </div>

          {/* Inventário de Armazenamento Local */}
          <div className="rounded-lg border border-[#27272a] bg-[#18181b] p-3.5">
            <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-[#71717a]">
              2. O que fica salvo localmente no seu dispositivo
            </div>
            <div className="space-y-1.5">
              <div className="flex flex-col justify-between gap-1 rounded border border-[#27272a] bg-[#121215] px-2.5 py-2 sm:flex-row sm:items-center">
                <code className="font-mono text-[11px] text-[#f4f4f5]">{CONFIG_STORAGE_KEY}</code>
                <span className="text-[11px] text-[#71717a]">
                  Suas preferências (formato, qualidade, largura máxima)
                </span>
              </div>
              <div className="flex flex-col justify-between gap-1 rounded border border-[#27272a] bg-[#121215] px-2.5 py-2 sm:flex-row sm:items-center">
                <code className="font-mono text-[11px] text-[#f4f4f5]">{PRESETS_STORAGE_KEY}</code>
                <span className="text-[11px] text-[#71717a]">
                  Presets personalizados salvos por você
                </span>
              </div>
              <div className="flex flex-col justify-between gap-1 rounded border border-[#27272a] bg-[#121215] px-2.5 py-2 sm:flex-row sm:items-center">
                <code className="font-mono text-[11px] text-[#f4f4f5]">{LGPD_ACK_STORAGE_KEY}</code>
                <span className="text-[11px] text-[#71717a]">
                  Registro local de ciência do aviso de privacidade
                </span>
              </div>
              <div className="flex flex-col justify-between gap-1 rounded border border-[#27272a] bg-[#121215] px-2.5 py-2 sm:flex-row sm:items-center">
                <code className="font-mono text-[11px] text-[#f4f4f5]">Cache PWA (Service Worker)</code>
                <span className="text-[11px] text-[#71717a]">
                  Interface e binários .wasm para uso offline (nunca arquivos seus)
                </span>
              </div>
            </div>
          </div>

          {/* Direitos do Titular */}
          <div className="rounded-lg border border-[#27272a] bg-[#18181b] p-3.5">
            <div className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-[#71717a]">
              3. Direitos do Titular e Eliminação Imediata (Art. 18 da LGPD)
            </div>
            <p>
              Os arquivos carregados na fila residem exclusivamente em memória volátil (RAM) e são
              liberados automaticamente via <code className="font-mono text-[#f4f4f5]">URL.revokeObjectURL</code>{' '}
              ao remover itens ou fechar a aba. Você também pode exercer seu direito de eliminação
              imediata limpando agora todas as preferências, presets, fila e cache offline:
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={isPurging}
                onClick={handlePurge}
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#fafafa] px-3 text-xs font-medium text-[#09090b] transition-colors duration-150 ease-out hover:bg-zinc-200 disabled:opacity-40"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                Apagar todos os dados locais
              </button>

              {purgedNotice && (
                <span className="text-xs font-medium text-emerald-400">
                  Dados locais apagados e configurações restauradas.
                </span>
              )}
            </div>
          </div>

          {/* Encarregado / Responsável */}
          <div className="rounded-lg border border-[#27272a] bg-[#18181b] p-3.5">
            <div className="mb-1 text-[11px] font-medium uppercase tracking-wider text-[#71717a]">
              4. Responsável pelo Projeto (Art. 41 da LGPD)
            </div>
            <p>
              Mantido por{' '}
              <a
                href="https://cauavitorio-dev.vercel.app/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[#f4f4f5] underline decoration-[#3f3f46] underline-offset-2 transition-colors duration-150 ease-out hover:decoration-[#f4f4f5]"
              >
                Cauã Vitório
              </a>
              . Dúvidas ou solicitações relacionadas à privacidade podem ser encaminhadas pelos
              canais de contato disponíveis no portfólio.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
