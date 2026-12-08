import { useEffect, useState, type CSSProperties } from 'react';
import { BookmarkPlus, X } from 'lucide-react';
import { BUILT_IN_PRESETS, useQueueStore } from '../store/useQueueStore';
import type {
  DocumentOutputFormat,
  MediaOutputFormat,
  Mp4VideoCodec,
  OutputFormat,
} from '../types';
import { sanitizeMaxWidth, sanitizeQuality } from '../utils/fileHelpers';

export type SettingsTab = 'image' | 'media' | 'document';

interface SettingsPanelProps {
  activeTab?: SettingsTab;
  onTabChange?: (tab: SettingsTab) => void;
}

const IMAGE_OUTPUT_FORMATS: { value: OutputFormat; label: string; hint: string }[] = [
  { value: 'webp', label: 'WebP', hint: 'Melhor equilíbrio web' },
  { value: 'avif', label: 'AVIF', hint: 'Máxima compressão' },
  { value: 'jpeg', label: 'JPEG', hint: 'Compatibilidade universal' },
  { value: 'png', label: 'PNG', hint: 'Gráficos e transparência' },
  { value: 'gif', label: 'GIF', hint: 'Imagem indexada compatível' },
  { value: 'svg', label: 'SVG', hint: 'Minificação (entradas SVG)' },
  { value: 'pdf', label: 'PDF', hint: 'Incorporar imagem em PDF' },
];

const MEDIA_OUTPUT_FORMATS: { value: MediaOutputFormat; label: string; hint: string }[] = [
  { value: 'mp4', label: 'MP4', hint: 'Universal (H.264 / H.265)' },
  { value: 'webm', label: 'WebM', hint: 'VP9 otimizado para web' },
  { value: 'mp3', label: 'MP3', hint: 'Extrair ou converter áudio' },
  { value: 'gif', label: 'GIF', hint: 'Animação leve sem áudio' },
];

const DOCUMENT_OUTPUT_FORMATS: { value: DocumentOutputFormat; label: string }[] = [
  { value: 'pdf', label: 'PDF' },
  { value: 'docx', label: 'DOCX' },
  { value: 'xlsx', label: 'XLSX' },
  { value: 'txt', label: 'TXT' },
  { value: 'png', label: 'PNG' },
  { value: 'webp', label: 'WebP' },
  { value: 'jpeg', label: 'JPEG' },
  { value: 'avif', label: 'AVIF' },
];

const QUICK_WIDTHS: { label: string; value: number | null }[] = [
  { label: 'Original', value: null },
  { label: '1920', value: 1920 },
  { label: '1280', value: 1280 },
  { label: '800', value: 800 },
];

const AUDIO_BITRATES = [128, 192, 256, 320];

const SHORT_PRESET_LABEL: Record<string, string> = {
  'builtin-balanced': 'Equilibrado',
  'builtin-hero': 'Web Hero',
  'builtin-blog': 'Thumb',
  'builtin-min': 'Mínimo',
};

const ACTIVE_AMBER_BTN =
  'border-[#f59e0b] bg-[#f59e0b] font-semibold text-[#09090b] hover:bg-[#fbbf24]';
const INACTIVE_BTN =
  'border-[#27272a] bg-[#18181b] text-[#d4d4d8] hover:bg-[#27272a] hover:text-[#fafafa]';

export function SettingsPanel({
  activeTab: controlledTab,
  onTabChange,
}: SettingsPanelProps) {
  const config = useQueueStore((s) => s.config);
  const customPresets = useQueueStore((s) => s.customPresets);
  const updateConfig = useQueueStore((s) => s.updateConfig);
  const resetConfig = useQueueStore((s) => s.resetConfig);
  const applyPreset = useQueueStore((s) => s.applyPreset);
  const saveCustomPreset = useQueueStore((s) => s.saveCustomPreset);
  const deleteCustomPreset = useQueueStore((s) => s.deleteCustomPreset);

  const [internalTab, setInternalTab] = useState<SettingsTab>('image');
  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = (tab: SettingsTab) => {
    if (onTabChange) onTabChange(tab);
    else setInternalTab(tab);
  };

  const [qualityInput, setQualityInput] = useState(String(config.qualidade));
  const [maxWidthInput, setMaxWidthInput] = useState(
    config.larguraMaxima ? String(config.larguraMaxima) : ''
  );
  const [showPresetForm, setShowPresetForm] = useState(false);
  const [newPresetName, setNewPresetName] = useState('');

  useEffect(() => {
    setQualityInput(String(config.qualidade));
  }, [config.qualidade]);

  useEffect(() => {
    setMaxWidthInput(config.larguraMaxima ? String(config.larguraMaxima) : '');
  }, [config.larguraMaxima]);

  const commitQualityInput = () => {
    const clean = sanitizeQuality(qualityInput);
    setQualityInput(String(clean));
    if (clean !== config.qualidade) {
      updateConfig({ qualidade: clean });
    }
  };

  const commitMaxWidthInput = () => {
    const clean = sanitizeMaxWidth(maxWidthInput);
    setMaxWidthInput(clean ? String(clean) : '');
    if (clean !== config.larguraMaxima) {
      updateConfig({ larguraMaxima: clean });
    }
  };

  const allPresets = [...BUILT_IN_PRESETS, ...customPresets];
  const effortPercent = ((config.esforco - 1) / 8) * 100;

  return (
    <div className="flex flex-col divide-y divide-[#27272a]/80">
      {/* Inspector Header */}
      <div className="flex items-center justify-between px-4 py-3">
        <span className="text-[11px] font-medium uppercase tracking-wider text-[#71717a]">
          Configurações
        </span>
        <button
          type="button"
          onClick={resetConfig}
          title="Restaurar padrões (Qualidade: 80, Largura: Original)"
          className="text-[11px] font-medium text-[#a1a1aa] transition-colors duration-150 ease-out hover:text-amber-400"
        >
          Restaurar padrões
        </button>
      </div>

      {/* Category Segmented Control */}
      <div className="px-4 py-3">
        <div className="grid grid-cols-3 rounded-md border border-[#27272a] bg-[#18181b] p-0.5 text-xs">
          {(
            [
              { id: 'image', label: 'Imagens', dotClass: 'bg-sky-400' },
              { id: 'media', label: 'Áudio/Vídeo', dotClass: 'bg-violet-400' },
              { id: 'document', label: 'Documentos', dotClass: 'bg-rose-400' },
            ] as { id: SettingsTab; label: string; dotClass: string }[]
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center justify-center gap-1.5 rounded py-1.5 transition-colors duration-150 ease-out ${
                  active
                    ? 'bg-[#27272a] font-medium text-[#fafafa]'
                    : 'text-[#a1a1aa] hover:text-[#f4f4f5]'
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${tab.dotClass}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {activeTab === 'image' && (
        <>
          {/* Compact 1-line Presets */}
          <div className="px-4 py-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-medium uppercase tracking-wider text-[#71717a]">
                Presets
              </span>
              <button
                type="button"
                onClick={() => setShowPresetForm((v) => !v)}
                title="Salvar configuração atual como preset"
                aria-label="Salvar preset"
                className="rounded p-1 text-[#71717a] transition-colors duration-150 ease-out hover:bg-[#18181b] hover:text-amber-400"
              >
                <BookmarkPlus className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            </div>

            {showPresetForm && (
              <form
                className="mb-2.5 flex gap-1.5"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (newPresetName.trim()) {
                    saveCustomPreset(newPresetName);
                    setNewPresetName('');
                    setShowPresetForm(false);
                  }
                }}
              >
                <input
                  type="text"
                  value={newPresetName}
                  onChange={(e) => setNewPresetName(e.target.value)}
                  placeholder="Nome do preset…"
                  maxLength={40}
                  className="h-7 min-w-0 flex-1 rounded-md border border-[#27272a] bg-[#18181b] px-2 text-xs text-[#f4f4f5] placeholder:text-[#71717a] focus:border-amber-500/60 focus:outline-none"
                />
                <button
                  type="submit"
                  className="h-7 rounded-md bg-[#f59e0b] px-2.5 text-xs font-semibold text-[#09090b] transition-colors duration-150 ease-out hover:bg-[#fbbf24]"
                >
                  Salvar
                </button>
              </form>
            )}

            <div className="flex flex-wrap gap-1.5">
              {allPresets.map((preset) => {
                const isActive =
                  config.formatoSaida === preset.formatoSaida &&
                  config.qualidade === preset.qualidade &&
                  config.larguraMaxima === preset.larguraMaxima;
                const label = SHORT_PRESET_LABEL[preset.id] ?? preset.nome;

                return (
                  <div
                    key={preset.id}
                    className={`inline-flex h-7 items-center rounded-md border text-xs transition-colors duration-150 ease-out ${
                      isActive ? ACTIVE_AMBER_BTN : INACTIVE_BTN
                    }`}
                  >
                    <button
                      type="button"
                      title={
                        preset.descricao ??
                        `${preset.formatoSaida.toUpperCase()} · Q:${preset.qualidade}`
                      }
                      onClick={() => applyPreset(preset)}
                      className="h-full px-2.5"
                    >
                      {label}
                    </button>
                    {!preset.builtIn && (
                      <button
                        type="button"
                        onClick={() => deleteCustomPreset(preset.id)}
                        className="mr-1 rounded p-0.5 opacity-60 transition-opacity hover:opacity-100"
                        aria-label={`Remover preset ${preset.nome}`}
                      >
                        <X className="h-3 w-3" strokeWidth={1.5} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Image Output Format */}
          <div className="px-4 py-3.5">
            <label className="mb-2 block text-[11px] font-medium uppercase tracking-wider text-[#71717a]">
              Formato de Saída
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {IMAGE_OUTPUT_FORMATS.map((fmt) => {
                const active = config.formatoSaida === fmt.value;
                return (
                  <button
                    key={fmt.value}
                    type="button"
                    title={fmt.hint}
                    onClick={() => updateConfig({ formatoSaida: fmt.value }, true)}
                    className={`h-8 rounded-md border text-xs transition-colors duration-150 ease-out ${
                      active ? ACTIVE_AMBER_BTN : `${INACTIVE_BTN} font-medium`
                    }`}
                  >
                    {fmt.label}
                  </button>
                );
              })}
            </div>

            {config.formatoSaida === 'svg' && (
              <p className="mt-2 text-[11px] text-sky-400/90">
                SVG é minificado mantendo vetor original (fotos raster usam WebP/AVIF/PNG/JPG).
              </p>
            )}
            {config.formatoSaida === 'pdf' && (
              <p className="mt-2 text-[11px] text-rose-400/90">
                Imagens são incorporadas em páginas PDF preservando proporção.
              </p>
            )}
          </div>
        </>
      )}

      {activeTab === 'media' && (
        <div className="space-y-4 px-4 py-3.5">
          <div>
            <label className="mb-2 block text-[11px] font-medium uppercase tracking-wider text-[#71717a]">
              Formato de Saída
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {MEDIA_OUTPUT_FORMATS.map((fmt) => {
                const active = config.formatoSaidaMidia === fmt.value;
                return (
                  <button
                    key={fmt.value}
                    type="button"
                    title={fmt.hint}
                    onClick={() => updateConfig({ formatoSaidaMidia: fmt.value }, true)}
                    className={`h-8 rounded-md border text-xs transition-colors duration-150 ease-out ${
                      active ? ACTIVE_AMBER_BTN : `${INACTIVE_BTN} font-medium`
                    }`}
                  >
                    {fmt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {config.formatoSaidaMidia === 'mp4' && (
            <div>
              <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-[#71717a]">
                Codec MP4
              </label>
              <div className="grid grid-cols-2 divide-x divide-[#27272a] overflow-hidden rounded-md border border-[#27272a] bg-[#18181b]">
                {(['h264', 'h265'] as Mp4VideoCodec[]).map((codec) => (
                  <button
                    key={codec}
                    type="button"
                    onClick={() => updateConfig({ codecVideoMp4: codec }, true)}
                    className={`h-7 text-xs transition-colors duration-150 ease-out ${
                      config.codecVideoMp4 === codec
                        ? 'bg-[#f59e0b] font-semibold text-[#09090b]'
                        : 'font-medium text-[#a1a1aa] hover:bg-[#27272a] hover:text-[#f4f4f5]'
                    }`}
                  >
                    {codec === 'h264' ? 'H.264' : 'H.265 / HEVC'}
                  </button>
                ))}
              </div>
              {config.codecVideoMp4 === 'h265' && (
                <p className="mt-1.5 text-[11px] text-amber-400/90">
                  H.265 em WebAssembly é significativamente mais lento que H.264.
                </p>
              )}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-[#71717a]">
              Bitrate de Áudio
            </label>
            <div className="grid grid-cols-4 divide-x divide-[#27272a] overflow-hidden rounded-md border border-[#27272a] bg-[#18181b]">
              {AUDIO_BITRATES.map((kbps) => (
                <button
                  key={kbps}
                  type="button"
                  onClick={() => updateConfig({ bitrateAudioKbps: kbps }, true)}
                  className={`h-7 font-mono text-xs tabular-nums transition-colors duration-150 ease-out ${
                    config.bitrateAudioKbps === kbps
                      ? 'bg-[#f59e0b] font-semibold text-[#09090b]'
                      : 'text-[#a1a1aa] hover:bg-[#27272a] hover:text-[#f4f4f5]'
                  }`}
                >
                  {kbps}k
                </button>
              ))}
            </div>
          </div>

          <p className="text-[11px] leading-relaxed text-[#71717a]">
            WebM utiliza VP9 via FFmpeg Wasm (codificação WebM AV1 não incluída client-side).
          </p>
        </div>
      )}

      {activeTab === 'document' && (
        <div className="space-y-3 px-4 py-3.5">
          <div>
            <label className="mb-2 block text-[11px] font-medium uppercase tracking-wider text-[#71717a]">
              Formato de Saída
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {DOCUMENT_OUTPUT_FORMATS.map((fmt) => {
                const active = config.formatoSaidaDocumento === fmt.value;
                return (
                  <button
                    key={fmt.value}
                    type="button"
                    onClick={() => updateConfig({ formatoSaidaDocumento: fmt.value }, true)}
                    className={`h-8 rounded-md border text-xs transition-colors duration-150 ease-out ${
                      active ? ACTIVE_AMBER_BTN : `${INACTIVE_BTN} font-medium`
                    }`}
                  >
                    {fmt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <p className="text-[11px] leading-relaxed text-[#71717a]">
            Múltiplas páginas de PDF convertidas para imagem são exportadas automaticamente em .ZIP.
          </p>
        </div>
      )}

      {/* Quality Slider (Default 80) */}
      <div className="px-4 py-3.5">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <label
              htmlFor="global-quality-number"
              className="text-[11px] font-medium uppercase tracking-wider text-[#71717a]"
            >
              Qualidade
            </label>
            {config.qualidade === 80 ? (
              <span className="rounded border border-amber-500/25 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] text-amber-400">
                Padrão 80
              </span>
            ) : (
              <button
                type="button"
                onClick={() => updateConfig({ qualidade: 80 }, true)}
                className="font-mono text-[10px] text-amber-400 transition-colors duration-150 ease-out hover:text-amber-300"
              >
                Resetar 80
              </button>
            )}
          </div>

          <div className="flex items-center gap-1">
            <input
              id="global-quality-number"
              type="number"
              min={1}
              max={100}
              value={qualityInput}
              onChange={(e) => {
                setQualityInput(e.target.value);
                const parsed = Number(e.target.value);
                if (
                  e.target.value !== '' &&
                  Number.isFinite(parsed) &&
                  parsed >= 1 &&
                  parsed <= 100
                ) {
                  updateConfig({ qualidade: Math.round(parsed) });
                }
              }}
              onBlur={commitQualityInput}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitQualityInput();
              }}
              className="no-spin h-6 w-12 rounded border border-[#27272a] bg-[#18181b] px-1.5 text-right font-mono text-xs font-medium tabular-nums text-[#f4f4f5] focus:border-amber-500/60 focus:outline-none"
            />
            <span className="font-mono text-xs text-[#71717a]">%</span>
          </div>
        </div>

        <input
          aria-label="Qualidade de compressão"
          type="range"
          min={1}
          max={100}
          value={config.qualidade}
          onChange={(e) => {
            const val = Number(e.target.value);
            setQualityInput(String(val));
            updateConfig({ qualidade: val });
          }}
          style={{ '--range-progress': `${config.qualidade}%` } as CSSProperties}
          className="studio-range w-full"
        />

        <div className="mt-1.5 flex justify-between text-[11px] text-[#71717a]">
          <span>Menor</span>
          <span>Máxima</span>
        </div>

        {activeTab === 'image' && config.formatoSaida === 'png' && (
          <p className="mt-2 text-[11px] text-[#71717a]">
            {config.qualidade === 100
              ? 'Modo lossless puro (OxiPNG).'
              : 'Quantização de paleta + OxiPNG (100 = lossless).'}
          </p>
        )}
      </div>

      {/* Max Width (Resize) */}
      <div className="px-4 py-3.5">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <label
            htmlFor="global-max-width"
            className="text-[11px] font-medium uppercase tracking-wider text-[#71717a]"
          >
            Largura Máxima
          </label>
          <div className="flex items-center gap-1">
            <input
              id="global-max-width"
              type="number"
              min={16}
              max={16384}
              placeholder="Original"
              value={maxWidthInput}
              onChange={(e) => {
                setMaxWidthInput(e.target.value);
                if (e.target.value === '') {
                  updateConfig({ larguraMaxima: null });
                } else {
                  const num = Number(e.target.value);
                  if (Number.isFinite(num) && num >= 16 && num <= 16384) {
                    updateConfig({ larguraMaxima: Math.round(num) });
                  }
                }
              }}
              onBlur={commitMaxWidthInput}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitMaxWidthInput();
              }}
              className="no-spin h-6 w-20 rounded border border-[#27272a] bg-[#18181b] px-2 text-right font-mono text-xs font-medium tabular-nums text-[#f4f4f5] placeholder:font-sans placeholder:font-normal placeholder:text-[#71717a] focus:border-amber-500/60 focus:outline-none"
            />
            <span className="font-mono text-xs text-[#71717a]">px</span>
          </div>
        </div>

        <div className="grid grid-cols-4 divide-x divide-[#27272a] overflow-hidden rounded-md border border-[#27272a] bg-[#18181b]">
          {QUICK_WIDTHS.map((chip) => {
            const active = config.larguraMaxima === chip.value;
            return (
              <button
                key={chip.label}
                type="button"
                onClick={() => updateConfig({ larguraMaxima: chip.value }, true)}
                className={`h-7 text-xs transition-colors duration-150 ease-out ${
                  chip.value !== null ? 'font-mono tabular-nums' : 'font-sans'
                } ${
                  active
                    ? 'bg-[#f59e0b] font-semibold text-[#09090b]'
                    : 'text-[#a1a1aa] hover:bg-[#27272a] hover:text-[#f4f4f5]'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-[#a1a1aa]">
          <input
            type="checkbox"
            checked={config.naoAmpliarMenores}
            onChange={(e) =>
              updateConfig({ naoAmpliarMenores: e.target.checked }, true)
            }
            className="h-3.5 w-3.5 rounded border-[#3f3f46] bg-[#18181b] accent-[#f59e0b]"
          />
          <span>Não ampliar menores</span>
        </label>
      </div>

      {activeTab === 'image' && (
        <>
          {/* Effort */}
          <div className="px-4 py-3.5">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-[11px] font-medium uppercase tracking-wider text-[#71717a]">
                Esforço
              </span>
              <span className="font-mono text-xs font-medium tabular-nums text-[#f4f4f5]">
                {config.esforco} / 9
              </span>
            </div>
            <input
              aria-label="Esforço de compressão"
              type="range"
              min={1}
              max={9}
              value={config.esforco}
              onChange={(e) => updateConfig({ esforco: Number(e.target.value) })}
              style={{ '--range-progress': `${effortPercent}%` } as CSSProperties}
              className="studio-range w-full"
            />
            <div className="mt-1.5 flex justify-between text-[11px] text-[#71717a]">
              <span>Rápido</span>
              <span>Compacto</span>
            </div>
          </div>

          {/* JPEG Background */}
          <div
            className={`px-4 py-3.5 transition-opacity duration-150 ease-out ${
              config.formatoSaida === 'jpeg' ? 'opacity-100' : 'opacity-60'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium uppercase tracking-wider text-[#71717a]">
                Fundo JPEG
              </span>
              <div className="flex items-center gap-1.5">
                <span className="mr-1 font-mono text-[11px] uppercase tabular-nums text-[#a1a1aa]">
                  {config.corFundoJpeg}
                </span>
                {['#FFFFFF', '#000000'].map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => updateConfig({ corFundoJpeg: hex }, true)}
                    className={`h-5 w-5 rounded border transition-colors duration-150 ease-out ${
                      config.corFundoJpeg.toUpperCase() === hex
                        ? 'border-[#f59e0b] ring-1 ring-[#f59e0b]'
                        : 'border-[#3f3f46]'
                    }`}
                    style={{ backgroundColor: hex }}
                    title={`Definir fundo ${hex}`}
                    aria-label={`Cor de fundo ${hex}`}
                  />
                ))}
                <input
                  type="color"
                  aria-label="Selecionar cor de fundo JPEG"
                  value={config.corFundoJpeg}
                  onChange={(e) => updateConfig({ corFundoJpeg: e.target.value })}
                  className="h-5 w-6 cursor-pointer rounded border border-[#3f3f46] bg-transparent p-0"
                />
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
