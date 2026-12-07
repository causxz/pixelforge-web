import * as Comlink from 'comlink';
import type {
  CodecWorkerApi,
  ProcessImageParams,
  ProcessImageResult,
} from './codec.worker';

interface WorkerSlot {
  worker: Worker;
  api: Comlink.Remote<CodecWorkerApi>;
  busy: boolean;
}

interface QueuedTask {
  itemId: string;
  revision: number;
  params: ProcessImageParams;
  resolve: (result: ProcessImageResult | null) => void;
  reject: (err: Error) => void;
}

export class WorkerPool {
  private slots: WorkerSlot[] = [];
  private queue: QueuedTask[] = [];
  private readonly maxWorkers: number;
  private initialized = false;

  constructor(maxWorkers?: number) {
    const cores =
      typeof navigator !== 'undefined' && navigator.hardwareConcurrency
        ? navigator.hardwareConcurrency
        : 4;
    this.maxWorkers = maxWorkers ?? Math.min(Math.max(cores, 2), 4);
  }

  private createSlot(): WorkerSlot {
    const worker = new Worker(new URL('./codec.worker.ts', import.meta.url), {
      type: 'module',
    });
    const api = Comlink.wrap<CodecWorkerApi>(worker);
    const slot: WorkerSlot = { worker, api, busy: false };

    worker.onerror = () => {
      this.recycleSlot(slot);
      this.pump();
    };

    return slot;
  }

  private ensurePool(): void {
    if (this.initialized) return;
    this.initialized = true;
    for (let i = 0; i < this.maxWorkers; i += 1) {
      this.slots.push(this.createSlot());
    }
  }

  private recycleSlot(slot: WorkerSlot): void {
    const idx = this.slots.indexOf(slot);
    if (idx === -1) return;
    try {
      slot.api[Comlink.releaseProxy]?.();
    } catch {
      // Ignore proxy release errors on crashed worker
    }
    slot.worker.terminate();
    this.slots[idx] = this.createSlot();
  }

  enqueue(
    itemId: string,
    revision: number,
    params: ProcessImageParams
  ): Promise<ProcessImageResult | null> {
    this.ensurePool();

    // Cancel any already-queued older revision for the same item
    this.cancelQueued(itemId);

    return new Promise((resolve, reject) => {
      this.queue.push({ itemId, revision, params, resolve, reject });
      this.pump();
    });
  }

  cancelQueued(itemId: string): void {
    for (let i = this.queue.length - 1; i >= 0; i -= 1) {
      if (this.queue[i].itemId === itemId) {
        const [removed] = this.queue.splice(i, 1);
        removed.resolve(null);
      }
    }
  }

  clearQueue(): void {
    while (this.queue.length > 0) {
      const task = this.queue.shift();
      task?.resolve(null);
    }
  }

  private pump(): void {
    for (const slot of this.slots) {
      if (slot.busy) continue;
      const next = this.queue.shift();
      if (!next) break;
      this.runTask(slot, next);
    }
  }

  private async runTask(slot: WorkerSlot, task: QueuedTask): Promise<void> {
    slot.busy = true;
    try {
      const transferBuf = task.params.buffer;
      const result = await slot.api.processImage(
        Comlink.transfer(task.params, [transferBuf])
      );
      task.resolve(result);
    } catch (error) {
      const err =
        error instanceof Error ? error : new Error('Erro ao processar imagem no Worker.');
      // Recycle worker if it failed catastrophically
      if (err.message.includes('Out of memory') || err.message.includes('unreachable')) {
        this.recycleSlot(slot);
      }
      task.reject(err);
    } finally {
      slot.busy = false;
      this.pump();
    }
  }

  terminateAll(): void {
    this.clearQueue();
    for (const slot of this.slots) {
      try {
        slot.api[Comlink.releaseProxy]?.();
      } catch {
        // ignore
      }
      slot.worker.terminate();
    }
    this.slots = [];
    this.initialized = false;
  }
}

export const workerPool = new WorkerPool();
