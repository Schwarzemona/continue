// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { Disposable, Event } from "vscode";
import { EventEmitter } from "vscode";

export type PromiseAdapter<T> = (
  value: T,
  resolve: (value: any) => void,
  reject: (reason: any) => void,
) => unknown;

const passthrough = (value: any, resolve: (value?: any) => void) => {
  resolve(value);
};

/**
 * Return a promise that resolves with the next emitted event, or with some future
 * event as decided by an adapter.
 *
 * If specified, the adapter is a function that will be called with
 * `(event, resolve, reject)`. It will be called once per event until it resolves or
 * rejects.
 *
 * The default adapter is the passthrough function `(value, resolve) => resolve(value)`.
 *
 * @param event the event
 * @param adapter controls resolution of the returned promise
 * @returns a promise that resolves or rejects as specified by the adapter
 */
export function promiseFromEvent<T, U>(
  event: Event<T>,
  adapter: PromiseAdapter<any> = passthrough,
): { promise: Promise<U>; cancel: EventEmitter<void> } {
  let subscription: Disposable;
  const cancel = new EventEmitter<void>();

  return {
    promise: new Promise<U>((resolve, reject) => {
      cancel.event((_) => {
        // reject の理由は Error にする（prefer-promise-reject-errors）。
        reject(new Error("Cancelled"));
      });
      subscription = event((value: T) => {
        try {
          Promise.resolve(adapter(value, resolve, reject)).catch(reject);
        } catch (error) {
          // catch 引数は unknown のため、Error 以外を Error へ包んで reject する。
          reject(error instanceof Error ? error : new Error(String(error)));
        }
      });
    }).then(
      (result: U) => {
        subscription.dispose();
        return result;
      },
      (error) => {
        subscription.dispose();
        throw error;
      },
    ),
    cancel,
  };
}
