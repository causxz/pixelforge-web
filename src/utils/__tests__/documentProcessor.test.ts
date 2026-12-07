import { describe, expect, it, vi } from 'vitest';

vi.mock('../../workers/pool', () => ({
  workerPool: {
    enqueue: vi.fn(),
    cancelQueued: vi.fn(),
    clearQueue: vi.fn(),
    terminateAll: vi.fn(),
  },
}));

import { PDFDocument } from 'pdf-lib';
import { processDocumentFile, sanitizeWinAnsi } from '../documentProcessor';

describe('documentProcessor', () => {
  it('sanitizes WinAnsi text while preserving Portuguese accents', () => {
    const input = '“Atenção”: coração, café, ônibus, pão — resumo… 🚀';
    const clean = sanitizeWinAnsi(input);
    expect(clean).toContain('"Atenção": coração, café, ônibus, pão - resumo...');
    expect(clean).not.toContain('🚀');
  });

  it('converts TXT with Portuguese accents into a valid PDF', async () => {
    const file = new File(
      ['Relatório de otimização:\nAção, coração, é, ô, ç, 100% local.'],
      'relatorio.txt',
      { type: 'text/plain' }
    );
    const res = await processDocumentFile({
      file,
      inputFormat: 'txt',
      outputFormat: 'pdf',
      quality: 80,
      effort: 4,
      maxWidth: null,
      noUpscale: true,
      jpegBgColor: '#FFFFFF',
    });

    expect(res.blob.type).toBe('application/pdf');
    expect(res.blob.size).toBeGreaterThan(200);
    const loaded = await PDFDocument.load(await res.blob.arrayBuffer());
    expect(loaded.getPageCount()).toBe(1);
  });

  it('converts TXT to DOCX and XLSX, and XLSX back to TXT', async () => {
    const txtFile = new File(['Nome;Valor\nPixel;80\nForge;100'], 'tabela.txt', {
      type: 'text/plain',
    });

    const docxRes = await processDocumentFile({
      file: txtFile,
      inputFormat: 'txt',
      outputFormat: 'docx',
      quality: 80,
      effort: 4,
      maxWidth: null,
      noUpscale: true,
      jpegBgColor: '#FFFFFF',
    });
    expect(docxRes.blob.size).toBeGreaterThan(500);

    const xlsxRes = await processDocumentFile({
      file: txtFile,
      inputFormat: 'txt',
      outputFormat: 'xlsx',
      quality: 80,
      effort: 4,
      maxWidth: null,
      noUpscale: true,
      jpegBgColor: '#FFFFFF',
    });
    expect(xlsxRes.blob.size).toBeGreaterThan(500);

    const xlsxFile = new File([await xlsxRes.blob.arrayBuffer()], 'tabela.xlsx');
    const backToTxt = await processDocumentFile({
      file: xlsxFile,
      inputFormat: 'xlsx',
      outputFormat: 'txt',
      quality: 80,
      effort: 4,
      maxWidth: null,
      noUpscale: true,
      jpegBgColor: '#FFFFFF',
    });
    const textOut = await backToTxt.blob.text();
    expect(textOut).toContain('Nome\tValor');
    expect(textOut).toContain('Pixel\t80');
  });
});
