// File name: editToolQueue.test.ts
// © 2026 Schwarzemona All rights reserved.
import { expect, test } from "vitest";
import { acquireEditToolLock, releaseEditToolLock } from "./editToolQueue";

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

test("acquireEditToolLock blocks the second caller until the first releases", async () => {
  await acquireEditToolLock("first");

  let secondAcquired = false;
  const second = acquireEditToolLock("second").then(() => {
    secondAcquired = true;
  });

  await tick();
  expect(secondAcquired).toBe(false);

  releaseEditToolLock("first");
  await second;
  expect(secondAcquired).toBe(true);
  releaseEditToolLock("second");
});

test("acquireEditToolLock grants the lock to waiters in request order", async () => {
  const order: string[] = [];

  await acquireEditToolLock("a");
  order.push("a");
  const b = acquireEditToolLock("b").then(() => order.push("b"));
  const c = acquireEditToolLock("c").then(() => order.push("c"));

  releaseEditToolLock("a");
  await b;
  releaseEditToolLock("b");
  await c;
  releaseEditToolLock("c");

  expect(order).toEqual(["a", "b", "c"]);
});

test("acquireEditToolLock proceeds immediately when no lock is held", async () => {
  await acquireEditToolLock("solo");
  releaseEditToolLock("solo");

  const result = await Promise.race([
    acquireEditToolLock("solo2").then(() => "acquired"),
    new Promise((resolve) =>
      setTimeout(() => {
        resolve("timeout");
      }, 50),
    ),
  ]);
  expect(result).toBe("acquired");
  releaseEditToolLock("solo2");
});

test("releaseEditToolLock is a no-op for unknown ids and idempotent for released ids", async () => {
  await acquireEditToolLock("held");
  releaseEditToolLock("unknown");
  expect(() => {
    releaseEditToolLock("held");
  }).not.toThrow();
  releaseEditToolLock("held");

  await acquireEditToolLock("after");
  releaseEditToolLock("after");
});

test("releaseEditToolLock unblocks queued caller canceled before acquiring", async () => {
  await acquireEditToolLock("holder");
  const canceledAcquire = acquireEditToolLock("canceled");
  releaseEditToolLock("canceled");
  releaseEditToolLock("holder");

  await canceledAcquire;

  await acquireEditToolLock("after");
  releaseEditToolLock("after");
});
