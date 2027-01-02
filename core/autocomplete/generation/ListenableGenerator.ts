// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { getErrorMessage } from "../../util/errors";

export class ListenableGenerator<T> {
  private readonly _source: AsyncGenerator<T>;
  private readonly _buffer: T[] = [];
  private readonly _listeners = new Set<(value: T | null) => void>();
  private _isEnded = false;
  private readonly _abortController: AbortController;

  constructor(
    source: AsyncGenerator<T>,
    private readonly onError: (e: unknown) => void,
    abortController: AbortController,
  ) {
    this._source = source;
    this._abortController = abortController;
    this._start().catch((e: unknown) => {
      console.log(`Listenable generator failed: ${getErrorMessage(e)}`);
    });
  }

  public cancel() {
    this._abortController.abort();
    this._isEnded = true;
  }

  private async _start() {
    try {
      for await (const value of this._source) {
        if (this._isEnded) {
          break;
        }
        this._buffer.push(value);
        for (const listener of this._listeners) {
          listener(value);
        }
      }
    } catch (e) {
      this.onError(e);
    } finally {
      this._isEnded = true;
      for (const listener of this._listeners) {
        listener(null);
      }
    }
  }

  listen(listener: (value: T | null) => void) {
    this._listeners.add(listener);
    for (const value of this._buffer) {
      listener(value);
    }
    if (this._isEnded) {
      listener(null);
    }
  }

  async *tee(): AsyncGenerator<T> {
    try {
      let i = 0;
      while (i < this._buffer.length) {
        yield this._buffer[i++];
      }
      while (!this._isEnded) {
        // Promise executor は同期的に実行されるため resolve は必ず代入されるが、
        // TS は executor 内での代入を追跡しない。undefined を含む宣言とガードで
        // 非 null アサーションなしに型を満たす。
        let resolve: ((value: T | null) => void) | undefined;
        const promise = new Promise<T | null>((res) => {
          resolve = res;
          this._listeners.add(res);
        });
        await promise;
        if (resolve) {
          this._listeners.delete(resolve);
        }

        // Possible timing caused something to slip in between
        // timers so we iterate over the buffer
        while (i < this._buffer.length) {
          yield this._buffer[i++];
        }
      }
    } finally {
      // this._listeners.delete(resolve!);
    }
  }
}
