import { useCallback, useEffect, useRef, useState } from 'react';
import { Upload } from 'lucide-react';

interface DropzoneProps {
  compact: boolean;
  onFilesAdded: (files: File[]) => void;
}

export function Dropzone({ compact, onFilesAdded }: DropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragActive, setIsDragActive] = useState(false);

  const handleFiles = useCallback(
    (fileList: FileList | File[] | null | undefined) => {
      if (!fileList) return;
      const arr = Array.from(fileList);
      if (arr.length > 0) {
        onFilesAdded(arr);
      }
    },
    [onFilesAdded]
  );

  // Global window drag & drop + Ctrl+V clipboard paste
  useEffect(() => {
    let dragCounter = 0;

    const handleWindowDragEnter = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes('Files')) {
        dragCounter += 1;
        setIsDragActive(true);
      }
    };

    const handleWindowDragLeave = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes('Files')) {
        dragCounter = Math.max(0, dragCounter - 1);
        if (dragCounter === 0) setIsDragActive(false);
      }
    };

    const handleWindowDragOver = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes('Files')) {
        e.preventDefault();
      }
    };

    const handleWindowDrop = (e: DragEvent) => {
      e.preventDefault();
      dragCounter = 0;
      setIsDragActive(false);
      if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
        handleFiles(e.dataTransfer.files);
      }
    };

    const handlePaste = (e: ClipboardEvent) => {
      const files: File[] = [];
      if (e.clipboardData?.files && e.clipboardData.files.length > 0) {
        files.push(...Array.from(e.clipboardData.files));
      } else if (e.clipboardData?.items) {
        for (const item of Array.from(e.clipboardData.items)) {
          if (item.kind === 'file') {
            const file = item.getAsFile();
            if (file) files.push(file);
          }
        }
      }

      if (files.length > 0) {
        e.preventDefault();
        const namedFiles = files.map((f, idx) =>
          f.name && f.name !== 'image.png'
            ? f
            : new File([f], `colada-${Date.now()}-${idx + 1}.png`, {
                type: f.type || 'image/png',
              })
        );
        handleFiles(namedFiles);
      }
    };

    window.addEventListener('dragenter', handleWindowDragEnter);
    window.addEventListener('dragleave', handleWindowDragLeave);
    window.addEventListener('dragover', handleWindowDragOver);
    window.addEventListener('drop', handleWindowDrop);
    window.addEventListener('paste', handlePaste);

    return () => {
      window.removeEventListener('dragenter', handleWindowDragEnter);
      window.removeEventListener('dragleave', handleWindowDragLeave);
      window.removeEventListener('dragover', handleWindowDragOver);
      window.removeEventListener('drop', handleWindowDrop);
      window.removeEventListener('paste', handlePaste);
    };
  }, [handleFiles]);

  return (
    <>
      {isDragActive && (
        <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-[#09090b]/85 backdrop-blur-[2px]">
          <div className="flex flex-col items-center gap-2.5 rounded-xl border border-amber-500/60 bg-[#121215] px-10 py-8 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-400">
              <Upload className="h-5 w-5" strokeWidth={1.75} />
            </div>
            <p className="text-sm font-medium text-[#f4f4f5]">
              Solte para adicionar à fila
            </p>
            <p className="text-xs text-[#a1a1aa]">
              Processamento 100% local no navegador
            </p>
          </div>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        multiple
        accept="image/png,image/jpeg,image/webp,image/avif,image/gif,image/bmp,image/svg+xml,audio/mpeg,video/mp4,video/webm,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/plain,.png,.jpg,.jpeg,.webp,.avif,.gif,.bmp,.svg,.mp3,.mp4,.webm,.pdf,.docx,.xlsx,.txt"
        className="hidden"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {compact ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className={`flex h-10 w-full items-center justify-between gap-3 rounded-lg border border-dashed px-3.5 text-left transition-colors duration-150 ease-out ${
            isDragActive
              ? 'border-solid border-amber-500/60 bg-amber-500/[0.04]'
              : 'border-[#27272a] bg-[#0e0e11] hover:border-amber-500/45 hover:bg-[#141418]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Upload className="h-4 w-4 text-amber-400" strokeWidth={1.5} />
            <span className="text-xs font-medium text-[#d4d4d8]">
              Adicionar mais arquivos ao lote
            </span>
          </div>
          <kbd className="rounded border border-[#27272a] bg-[#18181b] px-1.5 py-0.5 font-mono text-[10px] text-[#a1a1aa]">
            Ctrl+V
          </kbd>
        </button>
      ) : (
        <div
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          className={`group flex cursor-pointer flex-col items-center justify-center rounded-xl border bg-gradient-to-b from-[#141418] to-[#0e0e11] px-6 py-9 text-center transition-colors duration-150 ease-out ${
            isDragActive
              ? 'border-solid border-amber-500/60 bg-amber-500/[0.04]'
              : 'border-dashed border-[#3f3f46] hover:border-amber-500/45'
          }`}
        >
          <div
            className={`mb-3.5 flex h-11 w-11 items-center justify-center rounded-xl border transition-colors duration-150 ease-out ${
              isDragActive
                ? 'border-amber-500/45 bg-amber-500/15 text-amber-400'
                : 'border-[#27272a] bg-[#18181b] text-[#d4d4d8] group-hover:border-amber-500/40 group-hover:bg-amber-500/10 group-hover:text-amber-400'
            }`}
          >
            <Upload className="h-5 w-5" strokeWidth={1.6} />
          </div>

          <h2 className="text-sm font-medium text-[#f4f4f5] sm:text-base">
            Arraste qualquer arquivo aqui ou clique para selecionar
          </h2>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-[11px] text-[#a1a1aa]">
            <span className="rounded-md border border-[#27272a] bg-[#18181b] px-2 py-0.5 font-mono">
              Imagens até 50MB
            </span>
            <span className="rounded-md border border-[#27272a] bg-[#18181b] px-2 py-0.5 font-mono">
              Áudio/Vídeo até 250MB
            </span>
            <span className="inline-flex items-center gap-1 rounded-md border border-[#27272a] bg-[#18181b] px-2 py-0.5">
              <span>Colar</span>
              <kbd className="font-mono text-[#f4f4f5]">Ctrl+V</kbd>
            </span>
          </div>
        </div>
      )}
    </>
  );
}
