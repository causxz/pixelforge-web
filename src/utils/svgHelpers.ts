import { calculateTargetDimensions } from './fileHelpers';

/**
 * Minifica SVG 100% client-side removendo comentários XML, metadados de editores
 * (Inkscape, Illustrator, Sketch) e espaços redundantes sem alterar geometria.
 */
export function optimizeSvg(svgText: string): string {
  let out = svgText.trim();

  // Strip XML declaration & DOCTYPE if non-essential
  out = out.replace(/<\?xml[\s\S]*?\?>/gi, '');
  out = out.replace(/<!DOCTYPE[\s\S]*?>/gi, '');

  // Strip XML comments
  out = out.replace(/<!--[\s\S]*?-->/g, '');

  // Strip <metadata>...</metadata> and editor-specific tags
  out = out.replace(/<metadata[\s\S]*?<\/metadata>/gi, '');
  out = out.replace(/<sodipodi:namedview[\s\S]*?(\/>|<\/sodipodi:namedview>)/gi, '');
  out = out.replace(/<inkscape:[\s\S]*?(\/>|<\/inkscape:[^>]+>)/gi, '');

  // Strip editor-specific namespace attributes
  out = out.replace(/\s+(?:xmlns:)?(?:inkscape|sodipodi|sketch|illustrator):[a-zA-Z0-9_-]+="[^"]*"/g, '');
  out = out.replace(/\s+data-name="[^"]*"/g, '');

  // Collapse whitespace between tags and normalize multiple spaces
  out = out.replace(/>\s+</g, '><');
  out = out.replace(/\s{2,}/g, ' ');

  return out.trim();
}

function parseSvgNumericAttr(val: string | null): number | null {
  if (!val) return null;
  const trimmed = val.trim();
  if (trimmed.endsWith('%')) return null;
  const num = parseFloat(trimmed);
  return Number.isFinite(num) && num > 0 ? num : null;
}

export function extractSvgDimensions(svgText: string): { width: number; height: number } {
  const svgTagMatch = svgText.match(/<svg\b[^>]*>/i);
  if (!svgTagMatch) return { width: 1024, height: 1024 };
  const tag = svgTagMatch[0];

  const widthMatch = tag.match(/\bwidth\s*=\s*["']([^"']+)["']/i);
  const heightMatch = tag.match(/\bheight\s*=\s*["']([^"']+)["']/i);
  const viewBoxMatch = tag.match(/\bviewBox\s*=\s*["']([^"']+)["']/i);

  const wAttr = parseSvgNumericAttr(widthMatch?.[1] ?? null);
  const hAttr = parseSvgNumericAttr(heightMatch?.[1] ?? null);
  if (wAttr && hAttr) {
    return { width: Math.round(wAttr), height: Math.round(hAttr) };
  }

  if (viewBoxMatch) {
    const parts = viewBoxMatch[1]
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
      return { width: Math.round(parts[2]), height: Math.round(parts[3]) };
    }
  }

  return { width: 1024, height: 1024 };
}

export async function rasterizeSvgToPngBuffer(
  file: File,
  maxWidth: number | null,
  noUpscale: boolean
): Promise<{ buffer: ArrayBuffer; width: number; height: number }> {
  const svgText = await file.text();
  const natural = extractSvgDimensions(svgText);
  const target = calculateTargetDimensions(
    natural.width,
    natural.height,
    maxWidth,
    noUpscale
  );

  const svgBlob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Falha ao renderizar SVG no canvas.'));
      el.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = target.width;
    canvas.height = target.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Contexto 2D indisponível para rasterizar SVG.');
    }
    ctx.drawImage(img, 0, 0, target.width, target.height);

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Falha ao gerar PNG a partir do SVG.'));
        },
        'image/png'
      );
    });

    return {
      buffer: await pngBlob.arrayBuffer(),
      width: target.width,
      height: target.height,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}
