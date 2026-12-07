import { Document, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } from 'docx';
import { zip } from 'fflate';
import mammoth from 'mammoth/mammoth.browser.min.js';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import * as XLSX from 'xlsx';
import type { InputFormat, OutputFormat } from '../types';
import { workerPool } from '../workers/pool';
import {
  calculateTargetDimensions,
  getExtensionForFormat,
  getMimeForFormat,
} from './fileHelpers';
import { rasterizeSvgToPngBuffer } from './svgHelpers';

export interface DocumentProcessParams {
  file: File;
  inputFormat: InputFormat;
  outputFormat: OutputFormat;
  quality: number;
  effort: number;
  maxWidth: number | null;
  noUpscale: boolean;
  jpegBgColor: string;
  onProgress?: (percent: number) => void;
}

export interface DocumentProcessResult {
  blob: Blob;
  width?: number;
  height?: number;
  outputFileName?: string;
  extraNote?: string;
  elapsedMs: number;
}

let pdfJsConfigured = false;
async function getPdfJs() {
  const pdfjs = await import('pdfjs-dist');
  if (!pdfJsConfigured && typeof window !== 'undefined') {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url
    ).toString();
    pdfJsConfigured = true;
  }
  return pdfjs;
}

/**
 * Normaliza texto UTF-8 para caracteres seguros em WinAnsi (pdf-lib StandardFonts),
 * preservando integralmente acentuação em português (áéíóúâêôãõç).
 */
export function sanitizeWinAnsi(text: string): string {
  const normalized = text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\t/g, '  ')
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00A0/g, ' ')
    .replace(/[\u200B-\u200D\uFEFF]/g, '');

  let out = '';
  for (const ch of normalized) {
    const code = ch.codePointAt(0) ?? 0;
    if (
      ch === '\n' ||
      (code >= 0x20 && code <= 0x7e) ||
      (code >= 0xa0 && code <= 0xff) ||
      code === 0x20ac || // €
      code === 0x2022 // •
    ) {
      out += ch;
    } else {
      out += ' ';
    }
  }
  return out;
}

export async function createPdfFromText(title: string, text: string): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  if (title) pdfDoc.setTitle(sanitizeWinAnsi(title));
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 595.28; // A4
  const pageHeight = 841.89;
  const margin = 48;
  const maxLineWidth = pageWidth - margin * 2;
  const fontSize = 10.5;
  const lineHeight = 15;

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const addNewPage = () => {
    page = pdfDoc.addPage([pageWidth, pageHeight]);
    y = pageHeight - margin;
  };

  if (title) {
    const safeTitle = sanitizeWinAnsi(title);
    page.drawText(safeTitle, {
      x: margin,
      y,
      size: 13,
      font: boldFont,
      color: rgb(0.08, 0.1, 0.16),
    });
    y -= 24;
  }

  const cleanText = sanitizeWinAnsi(text);
  const paragraphs = cleanText.split('\n');

  for (const para of paragraphs) {
    if (para.trim() === '') {
      y -= lineHeight * 0.7;
      if (y < margin) addNewPage();
      continue;
    }

    const words = para.split(/\s+/);
    let currentLine = '';

    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      const width = font.widthOfTextAtSize(candidate, fontSize);
      if (width <= maxLineWidth) {
        currentLine = candidate;
      } else {
        if (currentLine) {
          if (y < margin) addNewPage();
          page.drawText(currentLine, {
            x: margin,
            y,
            size: fontSize,
            font,
            color: rgb(0.12, 0.14, 0.2),
          });
          y -= lineHeight;
        }
        // Break overly long single tokens if needed
        if (font.widthOfTextAtSize(word, fontSize) > maxLineWidth) {
          let chunk = '';
          for (const ch of word) {
            if (font.widthOfTextAtSize(chunk + ch, fontSize) > maxLineWidth && chunk) {
              if (y < margin) addNewPage();
              page.drawText(chunk, {
                x: margin,
                y,
                size: fontSize,
                font,
                color: rgb(0.12, 0.14, 0.2),
              });
              y -= lineHeight;
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          currentLine = chunk;
        } else {
          currentLine = word;
        }
      }
    }

    if (currentLine) {
      if (y < margin) addNewPage();
      page.drawText(currentLine, {
        x: margin,
        y,
        size: fontSize,
        font,
        color: rgb(0.12, 0.14, 0.2),
      });
      y -= lineHeight;
    }
  }

  return pdfDoc.save({ useObjectStreams: true });
}

export async function createPdfFromImage(
  file: File,
  inputFormat: InputFormat,
  quality: number,
  maxWidth: number | null,
  noUpscale: boolean,
  jpegBgColor: string
): Promise<{ bytes: Uint8Array; width: number; height: number }> {
  let encodedBuffer: ArrayBuffer;
  let embedAsJpeg = false;

  if (inputFormat === 'svg') {
    const raster = await rasterizeSvgToPngBuffer(file, maxWidth, noUpscale);
    if (quality < 95) {
      const jpegRes = await workerPool.enqueue(`pdf-img-${Date.now()}`, 1, {
        buffer: raster.buffer,
        inputFormat: 'png',
        outputFormat: 'jpeg',
        quality,
        effort: 4,
        maxWidth: null,
        noUpscale: true,
        jpegBgColor,
      });
      if (!jpegRes) throw new Error('Conversão cancelada.');
      encodedBuffer = jpegRes.buffer;
      embedAsJpeg = true;
    } else {
      encodedBuffer = raster.buffer;
    }
  } else {
    const rawBuf = await file.arrayBuffer();
    const targetFmt = inputFormat === 'jpeg' ? 'jpeg' : quality < 95 ? 'jpeg' : 'png';
    const workerRes = await workerPool.enqueue(`pdf-img-${Date.now()}`, 1, {
      buffer: rawBuf,
      inputFormat,
      outputFormat: targetFmt,
      quality,
      effort: 4,
      maxWidth,
      noUpscale,
      jpegBgColor,
    });
    if (!workerRes) throw new Error('Conversão cancelada.');
    encodedBuffer = workerRes.buffer;
    embedAsJpeg = targetFmt === 'jpeg';
  }

  const pdfDoc = await PDFDocument.create();
  const embedded = embedAsJpeg
    ? await pdfDoc.embedJpg(encodedBuffer)
    : await pdfDoc.embedPng(encodedBuffer);

  const page = pdfDoc.addPage([embedded.width, embedded.height]);
  page.drawImage(embedded, {
    x: 0,
    y: 0,
    width: embedded.width,
    height: embedded.height,
  });

  const bytes = await pdfDoc.save({ useObjectStreams: true });
  return { bytes, width: embedded.width, height: embedded.height };
}

export async function createDocxFromText(text: string): Promise<Blob> {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const paragraphs = lines.map(
    (line) =>
      new Paragraph({
        children: [new TextRun(line)],
      })
  );

  const doc = new Document({
    sections: [{ children: paragraphs }],
  });
  return Packer.toBlob(doc);
}

export async function createDocxFromTables(
  sheets: { name: string; rows: string[][] }[]
): Promise<Blob> {
  const children: (Paragraph | Table)[] = [];

  for (const sheet of sheets) {
    children.push(
      new Paragraph({
        children: [new TextRun({ text: sheet.name, bold: true, size: 26 })],
      })
    );

    if (sheet.rows.length > 0) {
      const maxCols = Math.max(...sheet.rows.map((r) => r.length), 1);
      const tableRows = sheet.rows.map((row, rowIdx) => {
        const cells: TableCell[] = [];
        for (let c = 0; c < maxCols; c += 1) {
          cells.push(
            new TableCell({
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: row[c] ?? '',
                      bold: rowIdx === 0,
                    }),
                  ],
                }),
              ],
            })
          );
        }
        return new TableRow({ children: cells });
      });

      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: tableRows,
        })
      );
    }

    children.push(new Paragraph({ children: [new TextRun('')] }));
  }

  const doc = new Document({
    sections: [{ children }],
  });
  return Packer.toBlob(doc);
}

function parseTextRowsForXlsx(text: string): string[][] {
  const lines = text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .filter((l) => l.length > 0);
  if (lines.length === 0) return [['']];

  const first = lines[0];
  let delimiter: string | null = null;
  if (first.includes('\t')) delimiter = '\t';
  else if (first.includes(';')) delimiter = ';';
  else if (first.includes(',')) delimiter = ',';

  return lines.map((line) => (delimiter ? line.split(delimiter) : [line]));
}

function parseXlsxSheets(buffer: ArrayBuffer): { name: string; rows: string[][] }[] {
  const wb = XLSX.read(buffer, { type: 'array' });
  return wb.SheetNames.map((name) => {
    const sheet = wb.Sheets[name];
    const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      defval: '',
    });
    return {
      name,
      rows: rows.map((row) =>
        Array.isArray(row) ? row.map((cell) => String(cell ?? '')) : []
      ),
    };
  });
}

function formatSheetsAsText(sheets: { name: string; rows: string[][] }[]): string {
  return sheets
    .map((sheet) => {
      const header = `=== ${sheet.name} ===`;
      const body = sheet.rows.map((r) => r.join('\t')).join('\n');
      return `${header}\n${body}`;
    })
    .join('\n\n');
}

function getBaseName(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  return idx > 0 ? fileName.slice(0, idx) : fileName;
}

async function readBlobText(blob: Blob): Promise<string> {
  if (typeof blob.text === 'function') {
    return blob.text();
  }
  return new Response(blob).text();
}

async function readBlobArrayBuffer(blob: Blob): Promise<ArrayBuffer> {
  if (typeof blob.arrayBuffer === 'function') {
    return blob.arrayBuffer();
  }
  return new Response(blob).arrayBuffer();
}

export async function processDocumentFile(
  params: DocumentProcessParams
): Promise<DocumentProcessResult> {
  const start = performance.now();
  const { file, inputFormat, outputFormat, quality, effort, maxWidth, noUpscale, jpegBgColor } =
    params;
  const baseName = getBaseName(file.name);

  if (inputFormat === 'txt') {
    const text = await readBlobText(file);
    if (outputFormat === 'txt') {
      const normalized = text.replace(/\r\n/g, '\n').trimEnd() + '\n';
      return {
        blob: new Blob([normalized], { type: getMimeForFormat('txt') }),
        elapsedMs: Math.max(1, Math.round(performance.now() - start)),
      };
    }
    if (outputFormat === 'pdf') {
      const bytes = await createPdfFromText(baseName, text);
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      return {
        blob: new Blob([copy.buffer], { type: getMimeForFormat('pdf') }),
        elapsedMs: Math.max(1, Math.round(performance.now() - start)),
      };
    }
    if (outputFormat === 'docx') {
      const blob = await createDocxFromText(text);
      return {
        blob,
        elapsedMs: Math.max(1, Math.round(performance.now() - start)),
      };
    }
    if (outputFormat === 'xlsx') {
      const rows = parseTextRowsForXlsx(text);
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet(rows);
      XLSX.utils.book_append_sheet(wb, ws, 'Dados');
      const outArr = XLSX.write(wb, {
        bookType: 'xlsx',
        type: 'array',
        compression: true,
      }) as ArrayBuffer;
      return {
        blob: new Blob([outArr], { type: getMimeForFormat('xlsx') }),
        elapsedMs: Math.max(1, Math.round(performance.now() - start)),
      };
    }
  }

  if (inputFormat === 'docx') {
    const arrayBuffer = await readBlobArrayBuffer(file);
    const extracted = await mammoth.extractRawText({ arrayBuffer });
    const text = extracted.value || '';

    if (outputFormat === 'txt') {
      return {
        blob: new Blob([text], { type: getMimeForFormat('txt') }),
        elapsedMs: Math.max(1, Math.round(performance.now() - start)),
      };
    }
    if (outputFormat === 'pdf') {
      const bytes = await createPdfFromText(baseName, text);
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      return {
        blob: new Blob([copy.buffer], { type: getMimeForFormat('pdf') }),
        extraNote: 'Conversão baseada em texto extraído do DOCX',
        elapsedMs: Math.max(1, Math.round(performance.now() - start)),
      };
    }
    if (outputFormat === 'docx') {
      const blob = await createDocxFromText(text);
      return {
        blob,
        elapsedMs: Math.max(1, Math.round(performance.now() - start)),
      };
    }
  }

  if (inputFormat === 'xlsx') {
    const arrayBuffer = await readBlobArrayBuffer(file);
    const sheets = parseXlsxSheets(arrayBuffer);

    if (outputFormat === 'txt') {
      const text = formatSheetsAsText(sheets);
      return {
        blob: new Blob([text], { type: getMimeForFormat('txt') }),
        elapsedMs: Math.max(1, Math.round(performance.now() - start)),
      };
    }
    if (outputFormat === 'pdf') {
      const text = formatSheetsAsText(sheets);
      const bytes = await createPdfFromText(baseName, text);
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      return {
        blob: new Blob([copy.buffer], { type: getMimeForFormat('pdf') }),
        extraNote: `${sheets.length} planilha(s) convertida(s) em texto tabular`,
        elapsedMs: Math.max(1, Math.round(performance.now() - start)),
      };
    }
    if (outputFormat === 'docx') {
      const blob = await createDocxFromTables(sheets);
      return {
        blob,
        elapsedMs: Math.max(1, Math.round(performance.now() - start)),
      };
    }
    if (outputFormat === 'xlsx') {
      const wb = XLSX.read(arrayBuffer, { type: 'array' });
      const outArr = XLSX.write(wb, {
        bookType: 'xlsx',
        type: 'array',
        compression: true,
      }) as ArrayBuffer;
      return {
        blob: new Blob([outArr], { type: getMimeForFormat('xlsx') }),
        elapsedMs: Math.max(1, Math.round(performance.now() - start)),
      };
    }
  }

  if (inputFormat === 'pdf') {
    const arrayBuffer = await readBlobArrayBuffer(file);

    if (outputFormat === 'pdf') {
      const pdfDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
      pdfDoc.setProducer('PixelForge Web');
      pdfDoc.setCreator('PixelForge Web');
      const bytes = await pdfDoc.save({ useObjectStreams: true });
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      return {
        blob: new Blob([copy.buffer], { type: getMimeForFormat('pdf') }),
        elapsedMs: Math.max(1, Math.round(performance.now() - start)),
      };
    }

    const pdfjs = await getPdfJs();
    const loadingTask = pdfjs.getDocument({ data: new Uint8Array(arrayBuffer) });
    const pdf = await loadingTask.promise;
    const totalPages = pdf.numPages;

    if (outputFormat === 'txt' || outputFormat === 'docx') {
      const pageTexts: string[] = [];
      for (let p = 1; p <= totalPages; p += 1) {
        params.onProgress?.(Math.round((p / totalPages) * 90));
        const page = await pdf.getPage(p);
        const content = await page.getTextContent();
        const strings = content.items
          .map((item) => ('str' in item ? item.str : ''))
          .filter(Boolean);
        pageTexts.push(`--- Página ${p} ---\n${strings.join(' ')}`);
      }
      const fullText = pageTexts.join('\n\n');

      if (outputFormat === 'txt') {
        params.onProgress?.(100);
        return {
          blob: new Blob([fullText], { type: getMimeForFormat('txt') }),
          extraNote: `${totalPages} página(s) extraída(s)`,
          elapsedMs: Math.max(1, Math.round(performance.now() - start)),
        };
      }

      const blob = await createDocxFromText(fullText);
      params.onProgress?.(100);
      return {
        blob,
        extraNote: `${totalPages} página(s) extraída(s) para DOCX`,
        elapsedMs: Math.max(1, Math.round(performance.now() - start)),
      };
    }

    if (
      outputFormat === 'png' ||
      outputFormat === 'jpeg' ||
      outputFormat === 'webp' ||
      outputFormat === 'avif'
    ) {
      const pageBuffers: { name: string; bytes: Uint8Array; width: number; height: number }[] = [];
      const ext = getExtensionForFormat(outputFormat);

      for (let p = 1; p <= totalPages; p += 1) {
        params.onProgress?.(Math.round(((p - 1) / totalPages) * 95));
        const page = await pdf.getPage(p);
        const baseViewport = page.getViewport({ scale: 2 });
        const targetDims = calculateTargetDimensions(
          Math.round(baseViewport.width),
          Math.round(baseViewport.height),
          maxWidth,
          noUpscale
        );
        const scale = (targetDims.width / baseViewport.width) * 2;
        const viewport = page.getViewport({ scale });

        const canvas = document.createElement('canvas');
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Contexto 2D indisponível para renderizar página do PDF.');
        }

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        await page.render({ canvasContext: ctx, viewport, canvas }).promise;

        const pngBlob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (b) => (b ? resolve(b) : reject(new Error('Falha ao capturar página PDF.'))),
            'image/png'
          );
        });
        const pngBuf = await pngBlob.arrayBuffer();

        const encoded = await workerPool.enqueue(`pdf-page-${Date.now()}-${p}`, 1, {
          buffer: pngBuf,
          inputFormat: 'png',
          outputFormat,
          quality,
          effort,
          maxWidth: null,
          noUpscale: true,
          jpegBgColor,
        });
        if (!encoded) throw new Error('Renderização cancelada.');

        pageBuffers.push({
          name: `${baseName}-pag-${p}.${ext}`,
          bytes: new Uint8Array(encoded.buffer),
          width: encoded.width,
          height: encoded.height,
        });
      }

      params.onProgress?.(100);

      if (pageBuffers.length === 1) {
        const single = pageBuffers[0];
        const copy = new Uint8Array(single.bytes.byteLength);
        copy.set(single.bytes);
        return {
          blob: new Blob([copy.buffer], { type: getMimeForFormat(outputFormat) }),
          width: single.width,
          height: single.height,
          elapsedMs: Math.max(1, Math.round(performance.now() - start)),
        };
      }

      const entries: Record<string, Uint8Array> = {};
      for (const pageItem of pageBuffers) {
        entries[pageItem.name] = pageItem.bytes;
      }
      const zipped = await new Promise<Uint8Array>((resolve, reject) => {
        zip(entries, { level: 0 }, (err, data) => {
          if (err) reject(err);
          else resolve(data);
        });
      });
      const copy = new Uint8Array(zipped.byteLength);
      copy.set(zipped);

      return {
        blob: new Blob([copy.buffer], { type: 'application/zip' }),
        outputFileName: `${baseName}-paginas.zip`,
        extraNote: `${totalPages} páginas exportadas em pacote .ZIP`,
        elapsedMs: Math.max(1, Math.round(performance.now() - start)),
      };
    }
  }

  throw new Error(
    `Conversão de ${inputFormat.toUpperCase()} para ${outputFormat.toUpperCase()} não suportada.`
  );
}
