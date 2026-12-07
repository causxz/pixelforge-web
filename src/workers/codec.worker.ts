import * as Comlink from 'comlink';
import { decode as decodeAvif, encode as encodeAvif } from '@jsquash/avif';
import { decode as decodeJpeg, encode as encodeJpeg } from '@jsquash/jpeg';
import { decode as decodePng, encode as encodePng } from '@jsquash/png';
import { decode as decodeWebp, encode as encodeWebp } from '@jsquash/webp';
import { optimise as optimiseOxipng } from '@jsquash/oxipng';
import resize from '@jsquash/resize';
import { GIFEncoder, applyPalette, quantize } from 'gifenc';
import UPNG from 'upng-js';
import type { InputFormat, OutputFormat } from '../types';
import {
  calculateTargetDimensions,
  getMimeForInputFormat,
  hexToRgb,
} from '../utils/fileHelpers';

export interface ProcessImageParams {
  buffer: ArrayBuffer;
  inputFormat: InputFormat;
  outputFormat: OutputFormat;
  quality: number;
  effort: number;
  maxWidth: number | null;
  noUpscale: boolean;
  jpegBgColor: string;
}

export interface ProcessImageResult {
  buffer: ArrayBuffer;
  width: number;
  height: number;
  elapsedMs: number;
}

async function decodeViaBrowserCanvas(
  buffer: ArrayBuffer,
  mimeType: string
): Promise<ImageData> {
  if (typeof createImageBitmap !== 'function' || typeof OffscreenCanvas === 'undefined') {
    throw new Error('Navegador sem suporte a OffscreenCanvas/createImageBitmap no Worker.');
  }
  const blob = new Blob([buffer], { type: mimeType });
  const bitmap = await createImageBitmap(blob);
  try {
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Não foi possível inicializar contexto 2D no OffscreenCanvas.');
    }
    ctx.drawImage(bitmap, 0, 0);
    return ctx.getImageData(0, 0, bitmap.width, bitmap.height);
  } finally {
    bitmap.close();
  }
}

async function decodeToImageData(
  buffer: ArrayBuffer,
  inputFormat: InputFormat
): Promise<ImageData> {
  // Note: Wasm decoders may detach or consume the passed buffer, so keep a slice for fallback
  const fallbackCopy = buffer.slice(0);

  try {
    switch (inputFormat) {
      case 'jpeg':
        return await decodeJpeg(buffer);
      case 'png':
        return await decodePng(buffer);
      case 'webp':
        return await decodeWebp(buffer);
      case 'avif': {
        const decoded = await decodeAvif(buffer);
        if (!decoded) {
          throw new Error('Falha ao decodificar imagem AVIF.');
        }
        return decoded;
      }
      case 'gif':
      case 'bmp':
        return await decodeViaBrowserCanvas(buffer, getMimeForInputFormat(inputFormat));
      default:
        throw new Error(`Formato de entrada não suportado pelo worker de imagem: ${inputFormat}`);
    }
  } catch (wasmErr) {
    // Fallback to native browser decoder via createImageBitmap when available
    try {
      return await decodeViaBrowserCanvas(fallbackCopy, getMimeForInputFormat(inputFormat));
    } catch {
      throw wasmErr instanceof Error
        ? wasmErr
        : new Error('Falha ao decodificar imagem.');
    }
  }
}

function flattenAlphaForJpeg(imageData: ImageData, hexBg: string): ImageData {
  const [bgR, bgG, bgB] = hexToRgb(hexBg);
  const src = imageData.data;
  const out = new Uint8ClampedArray(src.length);

  for (let i = 0; i < src.length; i += 4) {
    const alpha = src[i + 3] / 255;
    if (alpha >= 1) {
      out[i] = src[i];
      out[i + 1] = src[i + 1];
      out[i + 2] = src[i + 2];
      out[i + 3] = 255;
    } else if (alpha <= 0) {
      out[i] = bgR;
      out[i + 1] = bgG;
      out[i + 2] = bgB;
      out[i + 3] = 255;
    } else {
      const inv = 1 - alpha;
      out[i] = Math.round(src[i] * alpha + bgR * inv);
      out[i + 1] = Math.round(src[i + 1] * alpha + bgG * inv);
      out[i + 2] = Math.round(src[i + 2] * alpha + bgB * inv);
      out[i + 3] = 255;
    }
  }

  return new ImageData(out, imageData.width, imageData.height);
}

async function encodeImageData(
  imageData: ImageData,
  outputFormat: OutputFormat,
  quality: number,
  effort: number,
  jpegBgColor: string
): Promise<ArrayBuffer> {
  switch (outputFormat) {
    case 'avif': {
      // effort 1..9 -> speed 9..1 (higher effort = lower speed = better compression)
      const speed = Math.max(0, Math.min(10, 10 - effort));
      return await encodeAvif(imageData, {
        quality,
        speed,
        lossless: quality === 100,
      });
    }
    case 'webp': {
      // effort 1..9 -> method 0..6
      const method = Math.min(6, Math.max(0, Math.round((effort / 9) * 6)));
      return await encodeWebp(imageData, {
        quality,
        method,
        lossless: quality === 100 ? 1 : 0,
      });
    }
    case 'jpeg': {
      const opaque = flattenAlphaForJpeg(imageData, jpegBgColor);
      return await encodeJpeg(opaque, { quality });
    }
    case 'png': {
      const oxipngLevel = Math.min(4, Math.max(1, Math.ceil(effort / 2)));
      let basePngBuffer: ArrayBuffer;

      if (quality >= 100) {
        // RN002: Pure lossless PNG when quality === 100
        basePngBuffer = await encodePng(imageData);
      } else {
        // RN002: Palette quantization (lossy PNG) scaled by quality 1..99
        const colorCount = Math.max(
          4,
          Math.min(256, Math.round(4 + (quality / 99) * 252))
        );
        const rgbaCopy = new Uint8Array(imageData.data.length);
        rgbaCopy.set(imageData.data);
        basePngBuffer = UPNG.encode(
          [rgbaCopy.buffer],
          imageData.width,
          imageData.height,
          colorCount
        );
      }

      try {
        return await optimiseOxipng(basePngBuffer, {
          level: oxipngLevel,
          interlace: false,
          optimiseAlpha: quality < 100,
        });
      } catch {
        // Fallback if oxipng multi-thread init encounters environment restrictions
        return basePngBuffer;
      }
    }
    case 'gif': {
      const maxColors =
        quality >= 90
          ? 256
          : Math.max(16, Math.min(256, Math.round(16 + (quality / 100) * 240)));
      let hasTransparency = false;
      const pixels = imageData.data;
      for (let i = 3; i < pixels.length; i += 4) {
        if (pixels[i] < 128) {
          hasTransparency = true;
          break;
        }
      }
      const format = hasTransparency ? 'rgba4444' : 'rgb565';
      const palette = quantize(pixels, maxColors, {
        format,
        oneBitAlpha: hasTransparency,
      });
      const index = applyPalette(pixels, palette, format);
      const transparentIndex = hasTransparency
        ? palette.findIndex((c) => c[3] === 0)
        : -1;

      const gif = GIFEncoder();
      gif.writeFrame(index, imageData.width, imageData.height, {
        palette,
        transparent: transparentIndex >= 0,
        transparentIndex: transparentIndex >= 0 ? transparentIndex : 0,
      });
      gif.finish();
      const raw = gif.bytes();
      const copy = new Uint8Array(raw.byteLength);
      copy.set(raw);
      return copy.buffer;
    }
    default:
      throw new Error(`Formato de saída não suportado pelo worker de imagem: ${outputFormat}`);
  }
}

const workerApi = {
  async processImage(params: ProcessImageParams): Promise<ProcessImageResult> {
    const start = performance.now();

    let imageData = await decodeToImageData(params.buffer, params.inputFormat);

    const target = calculateTargetDimensions(
      imageData.width,
      imageData.height,
      params.maxWidth,
      params.noUpscale
    );

    if (target.resized) {
      imageData = await resize(imageData, {
        width: target.width,
        height: target.height,
        method: 'lanczos3',
      });
    }

    const outputBuffer = await encodeImageData(
      imageData,
      params.outputFormat,
      params.quality,
      params.effort,
      params.jpegBgColor
    );

    const elapsedMs = Math.max(1, Math.round(performance.now() - start));

    return Comlink.transfer(
      {
        buffer: outputBuffer,
        width: imageData.width,
        height: imageData.height,
        elapsedMs,
      },
      [outputBuffer]
    );
  },
};

export type CodecWorkerApi = typeof workerApi;

Comlink.expose(workerApi);
