export type FileCategory = 'image' | 'audio' | 'video' | 'document';

export type InputFormat =
  | 'avif'
  | 'webp'
  | 'jpeg'
  | 'png'
  | 'gif'
  | 'bmp'
  | 'svg'
  | 'mp3'
  | 'mp4'
  | 'webm'
  | 'pdf'
  | 'docx'
  | 'xlsx'
  | 'txt';

export type OutputFormat =
  | 'avif'
  | 'webp'
  | 'jpeg'
  | 'png'
  | 'gif'
  | 'svg'
  | 'mp3'
  | 'mp4'
  | 'webm'
  | 'pdf'
  | 'docx'
  | 'xlsx'
  | 'txt';

export type ImageOutputFormat = 'avif' | 'webp' | 'jpeg' | 'png' | 'gif' | 'svg' | 'pdf';
export type MediaOutputFormat = 'mp4' | 'webm' | 'mp3' | 'gif';
export type DocumentOutputFormat =
  | 'pdf'
  | 'docx'
  | 'xlsx'
  | 'txt'
  | 'png'
  | 'jpeg'
  | 'webp'
  | 'avif';

export type Mp4VideoCodec = 'h264' | 'h265';

export interface GlobalConfig {
  // Existing image settings (DVER v1.1 defaults preserved)
  formatoSaida: OutputFormat;
  qualidade: number;
  esforco: number;
  larguraMaxima: number | null;
  naoAmpliarMenores: boolean;
  corFundoJpeg: string;

  // Media & document settings
  formatoSaidaMidia: MediaOutputFormat;
  codecVideoMp4: Mp4VideoCodec;
  bitrateAudioKbps: number;
  formatoSaidaDocumento: DocumentOutputFormat;
}

export interface UserPreset {
  id: string;
  nome: string;
  descricao?: string;
  formatoSaida: OutputFormat;
  qualidade: number;
  larguraMaxima: number | null;
  builtIn?: boolean;
}

export interface ItemOverrides {
  formatoSaida?: OutputFormat;
  qualidade?: number;
  larguraMaxima?: number | null;
  codecVideoMp4?: Mp4VideoCodec;
  bitrateAudioKbps?: number;
}

export interface OptimizedResult {
  formatoFinal: OutputFormat;
  tamanhoFinalBytes: number;
  larguraFinal: number;
  alturaFinal: number;
  economiaPercentual: number;
  tempoMs: number;
  urlBlobSaida: string;
  blob: Blob;
  outputFileName?: string;
  extraNote?: string;
}

export type ImageItemStatus = 'queued' | 'processing' | 'done' | 'error';

export interface ImageItem {
  id: string;
  file: File;
  nomeOriginal: string;
  mimeOriginal: string;
  inputFormat: InputFormat;
  category: FileCategory;
  tamanhoOriginalBytes: number;
  larguraOriginal: number;
  alturaOriginal: number;
  overrides: ItemOverrides;
  status: ImageItemStatus;
  progress?: number;
  errorMessage?: string;
  warningMessage?: string;
  urlPreviewOriginal: string;
  resultado: OptimizedResult | null;
  revision: number;
}

export interface ValidationAlert {
  id: string;
  fileName: string;
  message: string;
  type: 'error' | 'warning' | 'info';
}
