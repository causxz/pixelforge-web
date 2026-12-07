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
          <div className="flex flex-col items-center gap-2.5 rounded-xl border border-[#f4f4f5] bg-[#121215] px-10 py-8 text-center">
            <Upload className="h-6 w-6 text-[#f4f4f5]" strokeWidth={1.5} />
            <p className="text-sm font-medium text-[#f4f4f5]">
              Solte para adicionar à fila
            </p>
            <p className="text-xs text-[#71717a]">
              Processamento 100% local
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
              ? 'border-solid border-[#f4f4f5] bg-[#18181b]'
              : 'border-[#27272a] bg-[#0c0c0e] hover:border-[#52525b] hover:bg-[#121215]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Upload className="h-4 w-4 text-[#71717a]" strokeWidth={1.5} />
            <span className="text-xs font-medium text-[#a1a1aa]">
              Adicionar mais arquivos
            </span>
          </div>
          <kbd className="rounded border border-[#27272a] bg-[#18181b] px-1.5 py-0.5 font-mono text-[10px] text-[#71717a]">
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
          className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border px-8 py-14 text-center transition-colors duration-150 ease-out ${
            isDragActive
              ? 'border-solid border-[#f4f4f5] bg-[#18181b]'
              : 'border-dashed border-[#3f3f46] bg-[#0c0c0e] hover:border-[#71717a] hover:bg-[#121215]'
          }`}
        >
          <Upload
            className="mb-3.5 h-6 w-6 text-[#a1a1aa]"
            strokeWidth={1.5}
          />
          <h2 className="text-sm font-medium text-[#f4f4f5]">
            Solte imagens aqui ou clique para selecionar
          </h2>
          <p className="mt-2 flex flex-wrap items-center justify-center gap-1.5 text-xs text-[#71717a]">
            <span>AVIF, WebP, PNG, JPG, SVG, GIF · MP3, MP4, WebM · PDF, DOCX, XLSX, TXT</span>
            <kbd className="rounded border border-[#27272a] bg-[#18181b] px-1.5 py-0.5 font-mono text-[11px] text-[#a1a1aa]">
              Ctrl+V
            </kbd>
          </p>
        </div>
      )}
    </>
  );
}
