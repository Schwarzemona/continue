// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { TextDecoder, TextEncoder } from "util";

import fetch, { Request, Response } from "node-fetch";
import { beforeAll } from "vitest";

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
