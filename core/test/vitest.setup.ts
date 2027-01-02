// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import fs from "fs";
import path from "path";
import { TextDecoder, TextEncoder } from "util";

import fetch, { Request, Response } from "node-fetch";
import { beforeAll } from "vitest";

// Per-Vitest-worker isolated CONTINUE_GLOBAL_DIR (the ~/.continue equivalent).
// VITEST_POOL_ID is unique per worker, so concurrent test files never write to
// the same global directory. Runs at setupFiles module scope, before each test
// file imports util/paths.ts (which caches CONTINUE_GLOBAL_DIR at module load).
const workerId = process.env.VITEST_POOL_ID ?? "0";
const continueGlobalDir = path.resolve(
  process.cwd(),
  "test",
  ".continue-test",
  workerId,
);
process.env.CONTINUE_GLOBAL_DIR = continueGlobalDir;
if (
  (globalThis as Record<string, unknown>).__continueGlobalDirInitialized !==
  true
) {
  (globalThis as Record<string, unknown>).__continueGlobalDirInitialized = true;
  fs.rmSync(continueGlobalDir, { recursive: true, force: true });
  fs.mkdirSync(continueGlobalDir, { recursive: true });
}

beforeAll(() => {
  // @ts-expect-error: assign to globalThis
  globalThis.fetch = fetch;
  // @ts-expect-error: assign to globalThis
  globalThis.Request = Request;
  // @ts-expect-error: assign to globalThis
  globalThis.Response = Response;
  globalThis.TextEncoder = TextEncoder;
  globalThis.TextDecoder = TextDecoder;
});
