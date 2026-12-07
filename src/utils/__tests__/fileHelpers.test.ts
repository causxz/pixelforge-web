import { describe, expect, it } from 'vitest';
import {
  MAX_FILE_SIZE_BYTES,
  calculateTargetDimensions,
  deduplicateFileNames,
  detectFileFormat,
  detectImageFormatByMagicBytes,
  getAllowedOutputFormats,
  getOutputFileName,
  sanitizeMaxWidth,
  sanitizeQuality,
  validateImageFile,
} from '../fileHelpers';
import { optimizeSvg } from '../svgHelpers';

describe('fileHelpers', () => {
  describe('detectImageFormatByMagicBytes', () => {
    it('detects PNG, JPEG, WebP, AVIF, GIF and BMP', () => {
      expect(
        detectImageFormatByMagicBytes(
          new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])
        )
      ).toBe('png');

      expect(
        detectImageFormatByMagicBytes(
          new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])
        )
      ).toBe('jpeg');

      // RIFF....WEBP
      expect(
        detectImageFormatByMagicBytes(
          new Uint8Array([
            0x52, 0x49, 0x46, 0x46, 0x24, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
          ])
        )
      ).toBe('webp');

      // ....ftypavif
      expect(
        detectImageFormatByMagicBytes(
          new Uint8Array([
            0x00, 0x00, 0x00, 0x20, 0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66,
          ])
        )
      ).toBe('avif');

      // GIF89a
      expect(
        detectImageFormatByMagicBytes(
          new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0, 0, 0, 0, 0, 0])
        )
      ).toBe('gif');

      // BM
      expect(
        detectImageFormatByMagicBytes(
          new Uint8Array([0x42, 0x4d, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
        )
      ).toBe('bmp');
    });

    it('rejects non-image files (e.g. PDF disguised as .jpg)', () => {
      const pdfBytes = new Uint8Array([
        0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x00, 0x00, 0x00,
      ]);
      expect(detectImageFormatByMagicBytes(pdfBytes)).toBeNull();
    });
  });

  describe('detectFileFormat (universal formats)', () => {
    it('detects SVG, PDF, MP3, MP4, WebM, DOCX, XLSX and TXT', async () => {
      const svg = new File(['<svg xmlns="http://www.w3.org/2000/svg"></svg>'], 'logo.svg', {
        type: 'image/svg+xml',
      });
      expect(await detectFileFormat(svg)).toEqual({ format: 'svg', category: 'image' });

      const pdf = new File(['%PDF-1.7\n...'], 'doc.pdf', { type: 'application/pdf' });
      expect(await detectFileFormat(pdf)).toEqual({ format: 'pdf', category: 'document' });

      const mp3 = new File([new Uint8Array([0x49, 0x44, 0x33, 0x03, 0, 0])], 'song.mp3', {
        type: 'audio/mpeg',
      });
      expect(await detectFileFormat(mp3)).toEqual({ format: 'mp3', category: 'audio' });

      const mp4 = new File(
        [new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x70, 0x34, 0x32])],
        'clip.mp4',
        { type: 'video/mp4' }
      );
      expect(await detectFileFormat(mp4)).toEqual({ format: 'mp4', category: 'video' });

      const webm = new File(
        [new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x82, 0x84, 0x77, 0x65, 0x62, 0x6d])],
        'clip.webm',
        { type: 'video/webm' }
      );
      expect(await detectFileFormat(webm)).toEqual({ format: 'webm', category: 'video' });

      const docx = new File([new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0])], 'texto.docx');
      expect(await detectFileFormat(docx)).toEqual({ format: 'docx', category: 'document' });

      const xlsx = new File([new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0])], 'dados.xlsx');
      expect(await detectFileFormat(xlsx)).toEqual({ format: 'xlsx', category: 'document' });

      const txt = new File(['Olá mundo\nLinha 2'], 'notas.txt', { type: 'text/plain' });
      expect(await detectFileFormat(txt)).toEqual({ format: 'txt', category: 'document' });
    });

    it('returns allowed output formats per input type', () => {
      expect(getAllowedOutputFormats('png')).toContain('pdf');
      expect(getAllowedOutputFormats('png')).toContain('gif');
      expect(getAllowedOutputFormats('mp4')).toEqual(['mp4', 'webm', 'mp3', 'gif']);
      expect(getAllowedOutputFormats('mp3')).toEqual(['mp3']);
      expect(getAllowedOutputFormats('txt')).toEqual(['pdf', 'docx', 'xlsx', 'txt']);
      expect(getAllowedOutputFormats('svg')).toContain('svg');
    });

    it('optimizes SVG cleanly without removing geometry', () => {
      const raw = `<?xml version="1.0"?>\n<!-- comment -->\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">\n  <metadata>Meta</metadata>\n  <rect width="10" height="10" />\n</svg>`;
      const min = optimizeSvg(raw);
      expect(min).not.toContain('<!--');
      expect(min).not.toContain('<metadata>');
      expect(min).toContain('<rect width="10" height="10" />');
    });
  });

  describe('validateImageFile', () => {
    it('rejects disguised PDF file', async () => {
      const fakeJpg = new File(
        [new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0, 0, 0, 0])],
        'relatorio.jpg',
        { type: 'image/jpeg' }
      );
      const res = await validateImageFile(fakeJpg);
      expect(res.valid).toBe(false);
    });

    it('rejects files larger than 50 MB', async () => {
      const oversized = {
        name: 'enorme.png',
        size: MAX_FILE_SIZE_BYTES + 1,
        slice: () => new Blob([]),
      } as unknown as File;
      const res = await validateImageFile(oversized);
      expect(res.valid).toBe(false);
      if (!res.valid) {
        expect(res.reason).toContain('50 MB');
      }
    });
  });

  describe('calculateTargetDimensions', () => {
    it('resizes 4000x3000 to 1920x1440 preserving aspect ratio', () => {
      expect(calculateTargetDimensions(4000, 3000, 1920, true)).toEqual({
        width: 1920,
        height: 1440,
        resized: true,
      });
    });

    it('does not upscale smaller image 800x600 when maxWidth is 1920 and noUpscale is true', () => {
      expect(calculateTargetDimensions(800, 600, 1920, true)).toEqual({
        width: 800,
        height: 600,
        resized: false,
      });
    });

    it('keeps original dimensions when maxWidth is null', () => {
      expect(calculateTargetDimensions(4000, 3000, null, true)).toEqual({
        width: 4000,
        height: 3000,
        resized: false,
      });
    });
  });

  describe('input sanitization & naming', () => {
    it('sanitizes quality bounds and defaults empty to 80', () => {
      expect(sanitizeQuality(0)).toBe(1);
      expect(sanitizeQuality(-10)).toBe(1);
      expect(sanitizeQuality(150)).toBe(100);
      expect(sanitizeQuality('')).toBe(80);
      expect(sanitizeQuality('abc')).toBe(80);
      expect(sanitizeQuality('65')).toBe(65);
    });

    it('sanitizes maxWidth and treats <= 0 or empty as null', () => {
      expect(sanitizeMaxWidth('')).toBeNull();
      expect(sanitizeMaxWidth(0)).toBeNull();
      expect(sanitizeMaxWidth(-5)).toBeNull();
      expect(sanitizeMaxWidth(null)).toBeNull();
      expect(sanitizeMaxWidth(1280)).toBe(1280);
    });

    it('replaces extensions and deduplicates filenames', () => {
      expect(getOutputFileName('banner.png', 'webp')).toBe('banner.webp');
      expect(getOutputFileName('photo.png', 'jpeg')).toBe('photo.jpg');
      expect(getOutputFileName('video.mp4', 'mp3')).toBe('video.mp3');
      expect(getOutputFileName('planilha.xlsx', 'pdf')).toBe('planilha.pdf');
      expect(
        deduplicateFileNames(['banner.webp', 'banner.webp', 'banner.webp'])
      ).toEqual(['banner.webp', 'banner (1).webp', 'banner (2).webp']);
    });
  });
});
