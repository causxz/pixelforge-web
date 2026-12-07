import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile } from '@ffmpeg/util';
import coreURL from '@ffmpeg/core?url';
import wasmURL from '@ffmpeg/core/wasm?url';
import type { InputFormat, MediaOutputFormat, Mp4VideoCodec } from '../types';
import { getExtensionForFormat, getMimeForFormat } from './fileHelpers';

export interface MediaProcessParams {
  file: File;
  inputFormat: InputFormat;
  outputFormat: MediaOutputFormat;
  quality: number; // 1..100 (default 80)
  maxWidth: number | null;
  noUpscale: boolean;
  mp4Codec: Mp4VideoCodec;
  audioBitrateKbps: number;
  onProgress?: (percent: number) => void;
}

export interface MediaProcessResult {
  blob: Blob;
  elapsedMs: number;
}

let ffmpegInstance: FFmpeg | null = null;
let loadPromise: Promise<FFmpeg> | null = null;
let execQueue: Promise<unknown> = Promise.resolve();

async function getFFmpeg(): Promise<FFmpeg> {
  if (ffmpegInstance && ffmpegInstance.loaded) {
    return ffmpegInstance;
  }
  if (!loadPromise) {
    loadPromise = (async () => {
      const ffmpeg = new FFmpeg();
      await ffmpeg.load({
        coreURL,
        wasmURL,
      });
      ffmpegInstance = ffmpeg;
      return ffmpeg;
    })().catch((err) => {
      loadPromise = null;
      throw err;
    });
  }
  return loadPromise;
}

function buildScaleFilter(maxWidth: number | null, noUpscale: boolean, evenHeight: boolean): string | null {
  if (!maxWidth || maxWidth <= 0) return null;
  const hExpr = evenHeight ? '-2' : '-1';
  if (noUpscale) {
    return `scale='min(${maxWidth},iw)':${hExpr}`;
  }
  return `scale=${maxWidth}:${hExpr}`;
}

export function processMediaFile(params: MediaProcessParams): Promise<MediaProcessResult> {
  const run = async (): Promise<MediaProcessResult> => {
    const start = performance.now();
    const ffmpeg = await getFFmpeg();

    const uniqueId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const inputExt = params.inputFormat === 'jpeg' ? 'jpg' : params.inputFormat;
    const outputExt = getExtensionForFormat(params.outputFormat);
    const inputPath = `in_${uniqueId}.${inputExt}`;
    const outputPath = `out_${uniqueId}.${outputExt}`;

    const recentLogs: string[] = [];
    const logHandler = ({ message }: { message: string }) => {
      recentLogs.push(message);
      if (recentLogs.length > 25) recentLogs.shift();
    };
    const progressHandler = ({ progress }: { progress: number }) => {
      if (params.onProgress && Number.isFinite(progress)) {
        const pct = Math.min(99, Math.max(0, Math.round(progress * 100)));
        params.onProgress(pct);
      }
    };

    ffmpeg.on('log', logHandler);
    ffmpeg.on('progress', progressHandler);

    try {
      const fileData = await fetchFile(params.file);
      await ffmpeg.writeFile(inputPath, fileData);

      const crf = Math.round(38 - (params.quality / 100) * 20); // Q=80 -> CRF 22
      const bitrate = Math.max(64, Math.min(320, params.audioBitrateKbps || 192));
      const isAnimatedImageInput = params.inputFormat === 'gif';
      const args: string[] = ['-i', inputPath];

      if (params.outputFormat === 'mp3') {
        args.push('-vn', '-c:a', 'libmp3lame', '-b:a', `${bitrate}k`, outputPath);
      } else if (params.outputFormat === 'mp4') {
        const scale = buildScaleFilter(params.maxWidth, params.noUpscale, true);
        if (scale) {
          args.push('-vf', scale);
        }
        if (params.mp4Codec === 'h265') {
          args.push(
            '-c:v',
            'libx265',
            '-crf',
            String(Math.min(51, crf + 4)),
            '-preset',
            'ultrafast',
            '-tag:v',
            'hvc1',
            '-pix_fmt',
            'yuv420p'
          );
        } else {
          args.push(
            '-c:v',
            'libx264',
            '-crf',
            String(crf),
            '-preset',
            'veryfast',
            '-pix_fmt',
            'yuv420p'
          );
        }
        if (isAnimatedImageInput) {
          args.push('-an');
        } else {
          args.push('-c:a', 'aac', '-b:a', `${bitrate}k`);
        }
        args.push('-movflags', '+faststart', outputPath);
      } else if (params.outputFormat === 'webm') {
        const scale = buildScaleFilter(params.maxWidth, params.noUpscale, true);
        if (scale) {
          args.push('-vf', scale);
        }
        args.push(
          '-c:v',
          'libvpx-vp9',
          '-crf',
          String(Math.min(63, Math.round(45 - (params.quality / 100) * 25))),
          '-b:v',
          '0',
          '-deadline',
          'realtime',
          '-cpu-used',
          '5',
          '-pix_fmt',
          'yuv420p'
        );
        if (isAnimatedImageInput) {
          args.push('-an');
        } else {
          args.push('-c:a', 'libopus', '-b:a', `${Math.min(bitrate, 192)}k`);
        }
        args.push(outputPath);
      } else if (params.outputFormat === 'gif') {
        const targetWidth = params.maxWidth ?? 640;
        const scaleExpr = params.noUpscale
          ? `scale='min(${targetWidth},iw)':-1:flags=lanczos`
          : `scale=${targetWidth}:-1:flags=lanczos`;
        args.push(
          '-vf',
          `fps=12,${scaleExpr},split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse`,
          outputPath
        );
      }

      const exitCode = await ffmpeg.exec(args);
      if (exitCode !== 0) {
        const tail = recentLogs.slice(-5).join(' | ');
        if (params.outputFormat === 'mp4' && params.mp4Codec === 'h265') {
          throw new Error(
            `Falha ao codificar MP4 H.265 neste navegador/build (${tail || 'tente H.264'}).`
          );
        }
        throw new Error(`FFmpeg retornou código ${exitCode}. ${tail}`);
      }

      const outputData = await ffmpeg.readFile(outputPath);
      const rawBytes =
        outputData instanceof Uint8Array
          ? outputData
          : new TextEncoder().encode(String(outputData));
      const copy = new Uint8Array(rawBytes.byteLength);
      copy.set(rawBytes);

      const blob = new Blob([copy.buffer], {
        type: getMimeForFormat(params.outputFormat),
      });

      params.onProgress?.(100);
      return {
        blob,
        elapsedMs: Math.max(1, Math.round(performance.now() - start)),
      };
    } finally {
      ffmpeg.off('log', logHandler);
      ffmpeg.off('progress', progressHandler);
      await Promise.allSettled([
        ffmpeg.deleteFile(inputPath),
        ffmpeg.deleteFile(outputPath),
      ]);
    }
  };

  const queued = execQueue.then(run, run);
  execQueue = queued.catch(() => {});
  return queued;
}
