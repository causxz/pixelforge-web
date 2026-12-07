// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../workers/pool', () => ({
  workerPool: {
    enqueue: vi.fn(),
    cancelQueued: vi.fn(),
    clearQueue: vi.fn(),
    terminateAll: vi.fn(),
  },
}));

import { DEFAULT_CONFIG, useQueueStore } from '../useQueueStore';
import type { ImageItem } from '../../types';

describe('useQueueStore', () => {
  beforeEach(() => {
    localStorage.clear();
    useQueueStore.setState({
      config: { ...DEFAULT_CONFIG },
      customPresets: [],
      items: [],
      alerts: [],
      compareItemId: null,
    });
  });

  it('initializes with default config (webp, quality 80, maxWidth null)', () => {
    const { config } = useQueueStore.getState();
    expect(config).toEqual({
      formatoSaida: 'webp',
      qualidade: 80,
      esforco: 4,
      larguraMaxima: null,
      naoAmpliarMenores: true,
      corFundoJpeg: '#FFFFFF',
      formatoSaidaMidia: 'mp4',
      codecVideoMp4: 'h264',
      bitrateAudioKbps: 192,
      formatoSaidaDocumento: 'pdf',
    });
  });

  it('restores default config (quality 80, maxWidth null) on resetConfig', () => {
    useQueueStore.getState().updateConfig({
      formatoSaida: 'avif',
      qualidade: 60,
      larguraMaxima: 1280,
    });

    expect(useQueueStore.getState().config.qualidade).toBe(60);
    expect(useQueueStore.getState().config.larguraMaxima).toBe(1280);

    useQueueStore.getState().resetConfig();

    const { config } = useQueueStore.getState();
    expect(config.formatoSaida).toBe('webp');
    expect(config.qualidade).toBe(80);
    expect(config.larguraMaxima).toBeNull();
  });

  it('revokes ObjectURLs on removeItem and clearAll', () => {
    const originalRevoke = URL.revokeObjectURL;
    const revokeSpy = vi.fn();
    Object.defineProperty(URL, 'revokeObjectURL', {
      value: revokeSpy,
      writable: true,
      configurable: true,
    });

    const mockItem1: ImageItem = {
      id: 'item-1',
      file: new File([new Uint8Array([1])], 'a.png', { type: 'image/png' }),
      nomeOriginal: 'a.png',
      mimeOriginal: 'image/png',
      inputFormat: 'png',
      category: 'image',
      tamanhoOriginalBytes: 100,
      larguraOriginal: 100,
      alturaOriginal: 100,
      overrides: {},
      status: 'done',
      urlPreviewOriginal: 'blob:orig-1',
      resultado: {
        formatoFinal: 'webp',
        tamanhoFinalBytes: 50,
        larguraFinal: 100,
        alturaFinal: 100,
        economiaPercentual: 50,
        tempoMs: 10,
        urlBlobSaida: 'blob:out-1',
        blob: new Blob(['ok']),
      },
      revision: 1,
    };

    const mockItem2: ImageItem = {
      ...mockItem1,
      id: 'item-2',
      nomeOriginal: 'b.png',
      urlPreviewOriginal: 'blob:orig-2',
      resultado: {
        ...mockItem1.resultado!,
        urlBlobSaida: 'blob:out-2',
      },
    };

    useQueueStore.setState({ items: [mockItem1, mockItem2] });

    useQueueStore.getState().removeItem('item-1');
    expect(revokeSpy).toHaveBeenCalledWith('blob:orig-1');
    expect(revokeSpy).toHaveBeenCalledWith('blob:out-1');
    expect(useQueueStore.getState().items).toHaveLength(1);

    useQueueStore.getState().clearAll();
    expect(revokeSpy).toHaveBeenCalledWith('blob:orig-2');
    expect(revokeSpy).toHaveBeenCalledWith('blob:out-2');
    expect(useQueueStore.getState().items).toHaveLength(0);

    if (originalRevoke) {
      Object.defineProperty(URL, 'revokeObjectURL', {
        value: originalRevoke,
        writable: true,
        configurable: true,
      });
    }
  });
});
