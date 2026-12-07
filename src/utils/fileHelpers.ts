import type { FileCategory, InputFormat, OutputFormat } from '../types';

export const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB for images & documents (RN001)
export const MAX_MEDIA_FILE_SIZE_BYTES = 250 * 1024 * 1024; // 250 MB for audio/video
export const MAX_SAFE_PIXELS = 100_000_000; // 100 MP OOM guard without resize
export const DEFAULT_QUALITY = 80;

export function sanitizeQuality(value: number | string): number {
  if (value === '' || value === null || value === undefined) {
    return DEFAULT_QUALITY;
  }
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) {
    return DEFAULT_QUALITY;
  }
  return Math.min(100, Math.max(1, Math.round(num)));
}

export function sanitizeMaxWidth(value: number | string | null | undefined): number | null {
  if (value === '' || value === null || value === undefined) {
    return null;
  }
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    return null;
  }
  return Math.min(16384, Math.max(16, Math.round(num)));
}

export function calculateTargetDimensions(
  origW: number,
  origH: number,
  maxWidth: number | null,
  noUpscale: boolean
): { width: number; height: number; resized: boolean } {
  if (!maxWidth || maxWidth <= 0 || origW <= 0 || origH <= 0) {
    return { width: origW, height: origH, resized: false };
  }
  if (noUpscale && origW <= maxWidth) {
    return { width: origW, height: origH, resized: false };
  }
  if (origW === maxWidth) {
    return { width: origW, height: origH, resized: false };
  }
  const height = Math.max(1, Math.round(origH * (maxWidth / origW)));
  return { width: maxWidth, height, resized: true };
}

export type RasterInputFormat = 'avif' | 'webp' | 'jpeg' | 'png' | 'gif' | 'bmp';

export function detectImageFormatByMagicBytes(bytes: Uint8Array): RasterInputFormat | null {
  if (bytes.length < 12) {
    if (bytes.length >= 2 && bytes[0] === 0x42 && bytes[1] === 0x4d) return 'bmp';
    if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      return 'jpeg';
    }
    if (bytes.length >= 6) {
      const gifHeader = String.fromCharCode(...bytes.slice(0, 6));
      if (gifHeader === 'GIF87a' || gifHeader === 'GIF89a') return 'gif';
    }
    if (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    ) {
      return 'png';
    }
    return null;
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'png';
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'jpeg';
  }

  // GIF: GIF87a / GIF89a
  const gifSig = String.fromCharCode(
    bytes[0],
    bytes[1],
    bytes[2],
    bytes[3],
    bytes[4],
    bytes[5]
  );
  if (gifSig === 'GIF87a' || gifSig === 'GIF89a') {
    return 'gif';
  }

  // BMP: BM
  if (bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return 'bmp';
  }

  // WebP: RIFF....WEBP
  const riff = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  const webp = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
  if (riff === 'RIFF' && webp === 'WEBP') {
    return 'webp';
  }

  // AVIF / ISOBMFF: ....ftyp + major/compatible brand (avif / avis / mif1 / msf1)
  const ftyp = String.fromCharCode(bytes[4], bytes[5], bytes[6], bytes[7]);
  if (ftyp === 'ftyp') {
    const brandSlice = String.fromCharCode(...bytes.slice(8, Math.min(bytes.length, 32)));
    if (
      brandSlice.includes('avif') ||
      brandSlice.includes('avis') ||
      brandSlice.includes('mif1') ||
      brandSlice.includes('msf1')
    ) {
      return 'avif';
    }
  }

  return null;
}

export function getCategoryForInput(format: InputFormat): FileCategory {
  switch (format) {
    case 'avif':
    case 'webp':
    case 'jpeg':
    case 'png':
    case 'gif':
    case 'bmp':
    case 'svg':
      return 'image';
    case 'mp3':
      return 'audio';
    case 'mp4':
    case 'webm':
      return 'video';
    case 'pdf':
    case 'docx':
    case 'xlsx':
    case 'txt':
      return 'document';
  }
}

export function getAllowedOutputFormats(inputFormat: InputFormat): OutputFormat[] {
  switch (inputFormat) {
    case 'jpeg':
    case 'png':
    case 'webp':
    case 'avif':
    case 'bmp':
      return ['webp', 'avif', 'jpeg', 'png', 'gif', 'pdf'];
    case 'svg':
      return ['svg', 'png', 'webp', 'avif', 'jpeg', 'gif', 'pdf'];
    case 'gif':
      return ['webp', 'avif', 'jpeg', 'png', 'gif', 'mp4', 'webm', 'pdf'];
    case 'mp4':
    case 'webm':
      return ['mp4', 'webm', 'mp3', 'gif'];
    case 'mp3':
      return ['mp3'];
    case 'pdf':
      return ['pdf', 'txt', 'docx', 'png', 'jpeg', 'webp', 'avif'];
    case 'docx':
      return ['pdf', 'txt', 'docx'];
    case 'xlsx':
      return ['pdf', 'txt', 'docx', 'xlsx'];
    case 'txt':
      return ['pdf', 'docx', 'xlsx', 'txt'];
  }
}

function getLowerExt(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  return idx >= 0 ? fileName.slice(idx + 1).toLowerCase() : '';
}

export async function detectFileFormat(
  file: File
): Promise<{ format: InputFormat; category: FileCategory } | null> {
  const headSlice = file.slice(0, 4096);
  const buffer = await headSlice.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const ext = getLowerExt(file.name);
  const mime = (file.type || '').toLowerCase();

  // 1. Raster images (PNG, JPEG, WebP, AVIF, GIF, BMP)
  const raster = detectImageFormatByMagicBytes(bytes);
  if (raster) {
    return { format: raster, category: 'image' };
  }

  // 2. PDF: %PDF-
  if (
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  ) {
    return { format: 'pdf', category: 'document' };
  }

  // 3. MP4 / QuickTime ISOBMFF (non-AVIF ftyp)
  if (bytes.length >= 12) {
    const ftyp = String.fromCharCode(bytes[4], bytes[5], bytes[6], bytes[7]);
    if (ftyp === 'ftyp') {
      const brandSlice = String.fromCharCode(...bytes.slice(8, Math.min(bytes.length, 32)));
      const mp4Brands = [
        'isom',
        'iso2',
        'mp41',
        'mp42',
        'avc1',
        'hvc1',
        'hev1',
        'M4V',
        'MSNV',
        'qt  ',
        'dash',
        'f4v',
      ];
      if (mp4Brands.some((b) => brandSlice.includes(b)) || ext === 'mp4' || mime.includes('mp4')) {
        return { format: 'mp4', category: 'video' };
      }
    }
  }

  // 4. WebM (EBML header 1A 45 DF A3)
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x1a &&
    bytes[1] === 0x45 &&
    bytes[2] === 0xdf &&
    bytes[3] === 0xa3
  ) {
    const asciiHead = String.fromCharCode(...bytes.slice(0, Math.min(bytes.length, 128))).toLowerCase();
    if (asciiHead.includes('webm') || ext === 'webm' || mime.includes('webm')) {
      return { format: 'webm', category: 'video' };
    }
  }

  // 5. MP3 (ID3 tag or MPEG sync word)
  if (bytes.length >= 3) {
    const isId3 = bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33;
    const isMpegSync = bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0;
    if (isId3 || (isMpegSync && (ext === 'mp3' || mime === 'audio/mpeg' || mime === 'audio/mp3'))) {
      return { format: 'mp3', category: 'audio' };
    }
  }

  // 6. DOCX / XLSX (ZIP magic bytes PK\x03\x04)
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04
  ) {
    if (ext === 'docx' || mime.includes('wordprocessingml')) {
      return { format: 'docx', category: 'document' };
    }
    if (ext === 'xlsx' || mime.includes('spreadsheetml')) {
      return { format: 'xlsx', category: 'document' };
    }
  }

  // 7. SVG (XML/Text containing <svg)
  const textHead = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  const lowerText = textHead.toLowerCase();
  if (
    lowerText.includes('<svg') &&
    (ext === 'svg' ||
      mime === 'image/svg+xml' ||
      lowerText.includes('http://www.w3.org/2000/svg'))
  ) {
    return { format: 'svg', category: 'image' };
  }

  // 8. TXT (plain text without null bytes)
  if (ext === 'txt' || mime === 'text/plain') {
    const hasNull = bytes.some((b) => b === 0);
    if (!hasNull) {
      return { format: 'txt', category: 'document' };
    }
  }

  return null;
}

export async function validateImageFile(
  file: File
): Promise<{ valid: true; format: RasterInputFormat } | { valid: false; reason: string }> {
  if (file.size === 0) {
    return {
      valid: false,
      reason: `O arquivo '${file.name}' está vazio e foi ignorado.`,
    };
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      reason: `O arquivo '${file.name}' excede o limite de 50 MB (${formatBytes(file.size)}) e foi ignorado.`,
    };
  }

  const headSlice = file.slice(0, 32);
  const buffer = await headSlice.arrayBuffer();
  const format = detectImageFormatByMagicBytes(new Uint8Array(buffer));

  if (!format) {
    return {
      valid: false,
      reason: `O arquivo '${file.name}' não é uma imagem suportada e foi ignorado.`,
    };
  }

  return { valid: true, format };
}

export async function validateSupportedFile(
  file: File
): Promise<
  | { valid: true; format: InputFormat; category: FileCategory }
  | { valid: false; reason: string }
> {
  if (file.size === 0) {
    return {
      valid: false,
      reason: `O arquivo '${file.name}' está vazio e foi ignorado.`,
    };
  }

  const detected = await detectFileFormat(file);
  if (!detected) {
    return {
      valid: false,
      reason: `O arquivo '${file.name}' não é um formato suportado ou está corrompido.`,
    };
  }

  const maxLimit =
    detected.category === 'audio' || detected.category === 'video'
      ? MAX_MEDIA_FILE_SIZE_BYTES
      : MAX_FILE_SIZE_BYTES;

  if (file.size > maxLimit) {
    const limitLabel =
      detected.category === 'audio' || detected.category === 'video' ? '250 MB' : '50 MB';
    return {
      valid: false,
      reason: `O arquivo '${file.name}' excede o limite de ${limitLabel} (${formatBytes(file.size)}) e foi ignorado.`,
    };
  }

  return { valid: true, ...detected };
}

export async function readImageDimensions(
  file: File
): Promise<{ width: number; height: number }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      const dims = { width: bitmap.width, height: bitmap.height };
      bitmap.close();
      return dims;
    } catch {
      // Fall back to HTMLImageElement
    }
  }

  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const dims = { width: img.naturalWidth, height: img.naturalHeight };
      URL.revokeObjectURL(url);
      resolve(dims);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Não foi possível ler as dimensões da imagem.'));
    };
    img.src = url;
  });
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${kb.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} KB`;
  }
  const mb = kb / 1024;
  return `${mb.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 })} MB`;
}

export function getExtensionForFormat(format: OutputFormat): string {
  switch (format) {
    case 'jpeg':
      return 'jpg';
    default:
      return format;
  }
}

export function getMimeForFormat(format: OutputFormat): string {
  switch (format) {
    case 'avif':
      return 'image/avif';
    case 'webp':
      return 'image/webp';
    case 'jpeg':
      return 'image/jpeg';
    case 'png':
      return 'image/png';
    case 'gif':
      return 'image/gif';
    case 'svg':
      return 'image/svg+xml';
    case 'mp3':
      return 'audio/mpeg';
    case 'mp4':
      return 'video/mp4';
    case 'webm':
      return 'video/webm';
    case 'pdf':
      return 'application/pdf';
    case 'docx':
      return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    case 'xlsx':
      return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    case 'txt':
      return 'text/plain;charset=utf-8';
  }
}

export function getMimeForInputFormat(format: InputFormat): string {
  switch (format) {
    case 'bmp':
      return 'image/bmp';
    default:
      return getMimeForFormat(format);
  }
}

export function getOutputFileName(originalName: string, format: OutputFormat): string {
  const ext = getExtensionForFormat(format);
  const lastDot = originalName.lastIndexOf('.');
  const baseName = lastDot > 0 ? originalName.slice(0, lastDot) : originalName;
  return `${baseName}.${ext}`;
}

export function deduplicateFileNames(names: string[]): string[] {
  const counts = new Map<string, number>();
  return names.map((name) => {
    const key = name.toLowerCase();
    const seen = counts.get(key) ?? 0;
    counts.set(key, seen + 1);
    if (seen === 0) return name;
    const lastDot = name.lastIndexOf('.');
    if (lastDot > 0) {
      const base = name.slice(0, lastDot);
      const ext = name.slice(lastDot);
      return `${base} (${seen})${ext}`;
    }
    return `${name} (${seen})`;
  });
}

export function hexToRgb(hex: string): [number, number, number] {
  const cleaned = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return [
      parseInt(cleaned.slice(0, 2), 16),
      parseInt(cleaned.slice(2, 4), 16),
      parseInt(cleaned.slice(4, 6), 16),
    ];
  }
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    return [
      parseInt(cleaned[0] + cleaned[0], 16),
      parseInt(cleaned[1] + cleaned[1], 16),
      parseInt(cleaned[2] + cleaned[2], 16),
    ];
  }
  return [255, 255, 255];
}
