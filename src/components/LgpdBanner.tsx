import { LGPD_ACK_STORAGE_KEY } from '../store/useQueueStore';

interface LgpdBannerProps {
  visible: boolean;
  onAcknowledge: () => void;
  onOpenPrivacy: () => void;
}

export function LgpdBanner({
  visible,
  onAcknowledge,
  onOpenPrivacy,
}: LgpdBannerProps) {
  if (!visible) return null;

  const handleAccept = () => {
    try {
      localStorage.setItem(LGPD_ACK_STORAGE_KEY, '1');
    } catch {
      // Ignore storage errors
    }
    onAcknowledge();
  };

  return (
    <div
      role="region"
      aria-label="Aviso de privacidade LGPD"
      className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[#27272a] bg-[#121215] px-4 py-2 text-xs text-[#a1a1aa]"
    >
      <div className="flex items-center gap-2">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
        <p className="leading-snug">
          <strong className="font-medium text-[#f4f4f5]">Privacidade (LGPD):</strong>{' '}
          seus arquivos são processados 100% no seu navegador e nunca são enviados a servidores.
          Usamos apenas <code className="font-mono text-[11px] text-[#f4f4f5]">localStorage</code>{' '}
          para salvar suas preferências — sem cookies de rastreamento.
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={onOpenPrivacy}
          className="h-7 rounded-md border border-[#27272a] bg-[#18181b] px-2.5 text-xs font-medium text-[#d4d4d8] transition-colors duration-150 ease-out hover:bg-[#27272a] hover:text-[#f4f4f5]"
        >
          Política LGPD
        </button>
        <button
          type="button"
          onClick={handleAccept}
          className="h-7 rounded-md bg-[#fafafa] px-3 text-xs font-medium text-[#09090b] transition-colors duration-150 ease-out hover:bg-zinc-200"
        >
          Entendi
        </button>
      </div>
    </div>
  );
}
