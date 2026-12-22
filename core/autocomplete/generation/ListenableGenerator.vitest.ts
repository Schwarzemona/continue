// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { describe, expect, it, vi } from "vitest";

import { ListenableGenerator } from "./ListenableGenerator";

describe("ListenableGenerator", () => {
  // Helper function to create an async generator
  async function* asyncGenerator<T>(values: T[], delay = 0) {
    for (const value of values) {
      if (delay > 0) {
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
      yield value;
    }
  }

  /**
   * Resolves once the source has produced `count` values (or has ended).
   * Replaces wall-clock waits so that a contended event loop cannot let the
   * assertions run before the values exist.
   */
  function waitForProduced<T>(
    lg: ListenableGenerator<T>,
    count = 1,
  ): Promise<void> {
    let seen = 0;
    return new Promise<void>((resolve) => {
      lg.listen((value) => {
        if (value === null || ++seen >= count) {
          resolve();
        }
      });
    });
  }

  /**
   * Registers a recording listener and returns a promise that resolves when
   * that listener receives the end signal (null).
   */
  function listenUntilEnd<T>(lg: ListenableGenerator<T>) {
    const listener = vi.fn();
    const waitForEnd = new Promise<void>((resolve) => {
      lg.listen((value) => {
        listener(value);
        if (value === null) {
          resolve();
        }
      });
    });
    return { listener, waitForEnd };
  }

  it("should yield values from the source generator via tee()", async () => {
    const values = [1, 2, 3];
    const source = asyncGenerator(values);
    const onError = vi.fn();

    const lg = new ListenableGenerator<number>(
      source,
      onError,
      new AbortController(),
    );

    const result: number[] = [];
    for await (const value of lg.tee()) {
      result.push(value);
    }

    expect(result).toEqual(values);
    expect(onError).not.toHaveBeenCalled();
  });

  it("should allow listeners to receive values", async () => {
    const values = [1, 2, 3];
    const source = asyncGenerator(values, 10); // Introduce delay to simulate async behavior
    const onError = vi.fn();

    const lg = new ListenableGenerator<number>(
      source,
      onError,
      new AbortController(),
    );

    // Subscribe late, but deterministically: only after the first value has
    // actually been produced, no matter how slow the event loop is
    await waitForProduced(lg, 1);

    const { listener, waitForEnd } = listenUntilEnd(lg);

    // Wait for the generator to actually finish
    await waitForEnd;

    expect(listener).toHaveBeenCalledWith(1);
    expect(listener).toHaveBeenCalledWith(2);
    expect(listener).toHaveBeenCalledWith(3);
    // Listener should receive null at the end
    expect(listener).toHaveBeenCalledWith(null);
    expect(onError).not.toHaveBeenCalled();
  });

  it("should buffer values for listeners added after some values have been yielded", async () => {
    const values = [1, 2, 3];
    const source = asyncGenerator(values, 10);
    const onError = vi.fn();

    const lg = new ListenableGenerator<number>(
      source,
      onError,
      new AbortController(),
    );

    const { listener: initialListener, waitForEnd: waitForInitialEnd } =
      listenUntilEnd(lg);

    // Add a second listener once the first value has been yielded
    await waitForProduced(lg, 1);
    const { listener: newListener, waitForEnd: waitForNewEnd } =
      listenUntilEnd(lg);

    // Wait for the generator to actually finish
    await Promise.all([waitForInitialEnd, waitForNewEnd]);

    // Both listeners should have received all values
    [initialListener, newListener].forEach((listener) => {
      expect(listener).toHaveBeenCalledWith(1);
      expect(listener).toHaveBeenCalledWith(2);
      expect(listener).toHaveBeenCalledWith(3);
      expect(listener).toHaveBeenCalledWith(null);
    });
    expect(onError).not.toHaveBeenCalled();
  });

  it("should handle cancellation", async () => {
    const values = [1, 2, 3, 4, 5];
    const source = asyncGenerator(values, 10);
    const onError = vi.fn();

    const lg = new ListenableGenerator<number>(
      source,
      onError,
      new AbortController(),
    );

    const result: number[] = [];
    const teeIterator = lg.tee();

    const consume = async () => {
      for await (const value of teeIterator) {
        result.push(value);
        if (value === 3) {
          lg.cancel();
        }
      }
    };

    await consume();

    expect(result).toEqual([1, 2, 3]);
    expect(lg["_isEnded"]).toBe(true);
  });

  it("should call onError when the source generator throws an error", async () => {
    async function* errorGenerator() {
      yield 1;
      throw new Error("Test error");
    }

    const source = errorGenerator();
    const onError = vi.fn();

    const lg = new ListenableGenerator<number>(
      source,
      onError,
      new AbortController(),
    );

    const result: number[] = [];
    for await (const value of lg.tee()) {
      result.push(value);
    }

    expect(result).toEqual([1]);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith(new Error("Test error"));
  });

  it("should notify listeners when the generator ends", async () => {
    const values = [1, 2, 3];
    const source = asyncGenerator(values);
    const onError = vi.fn();

    const lg = new ListenableGenerator<number>(
      source,
      onError,
      new AbortController(),
    );

    const { listener, waitForEnd } = listenUntilEnd(lg);

    // Wait for the generator to actually finish
    await waitForEnd;

    expect(listener).toHaveBeenCalledWith(1);
    expect(listener).toHaveBeenCalledWith(2);
    expect(listener).toHaveBeenCalledWith(3);
    expect(listener).toHaveBeenCalledWith(null);
    expect(onError).not.toHaveBeenCalled();
  });
});
