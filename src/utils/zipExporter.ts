import { zip } from 'fflate';
import type { ImageItem } from '../types';
import { deduplicateFileNames, getOutputFileName } from './fileHelpers';

export async function exportBatchAsZip(items: ImageItem[]): Promise<void> {
  const completed = items.filter((item) => item.status === 'done' && item.resultado);
  if (completed.length === 0) return;

  const rawNames = completed.map(
    (item) =>
      item.resultado!.outputFileName ??
      getOutputFileName(item.nomeOriginal, item.resultado!.formatoFinal)
  );
  const uniqueNames = deduplicateFileNames(rawNames);

  const entries: Record<string, Uint8Array> = {};
  await Promise.all(
    completed.map(async (item, index) => {
      const buffer = await item.resultado!.blob.arrayBuffer();
      entries[uniqueNames[index]] = new Uint8Array(buffer);
    })
  );

  const zippedBytes = await new Promise<Uint8Array>((resolve, reject) => {
    zip(entries, { level: 0 }, (err, data) => {
      if (err) reject(err);
      else resolve(data);
    });
  });

  const copyBuffer = new Uint8Array(zippedBytes.byteLength);
  copyBuffer.set(zippedBytes);
  const blob = new Blob([copyBuffer.buffer], { type: 'application/zip' });
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'pixelforge-otimizadas.zip';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function downloadSingleItem(item: ImageItem): void {
  if (!item.resultado) return;
  const fileName =
    item.resultado.outputFileName ??
    getOutputFileName(item.nomeOriginal, item.resultado.formatoFinal);
  const anchor = document.createElement('a');
  anchor.href = item.resultado.urlBlobSaida;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}
