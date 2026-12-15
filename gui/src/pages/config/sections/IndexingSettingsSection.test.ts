// File name: IndexingSettingsSection.test.ts
// © 2026 Schwarzemona All rights reserved.
import type { BrowserSerializedContinueConfig } from "core";
import { expect, test } from "vitest";
import { getCodebaseIndexingStatus } from "./IndexingSettingsSection";

function makeConfig(config: unknown): BrowserSerializedContinueConfig {
  return config as BrowserSerializedContinueConfig;
}

test("getCodebaseIndexingStatus returns enabled when indexing is ready", () => {
  const status = getCodebaseIndexingStatus(
    makeConfig({
      disableIndexing: false,
      selectedModelByRole: { embed: { title: "embed" } },
      contextProviders: [{ title: "codebase", dependsOnIndexing: true }],
    }),
  );

  expect(status).toEqual({ willIndex: true, reason: "" });
});

test("getCodebaseIndexingStatus returns disabled when indexing is disabled", () => {
  const status = getCodebaseIndexingStatus(
    makeConfig({
      disableIndexing: true,
      selectedModelByRole: { embed: { title: "embed" } },
      contextProviders: [{ title: "codebase", dependsOnIndexing: true }],
    }),
  );

  expect(status).toEqual({
    willIndex: false,
    reason: "索引作成が無効です",
  });
});

test("getCodebaseIndexingStatus returns disabled when no embed model is selected", () => {
  const status = getCodebaseIndexingStatus(
    makeConfig({
      disableIndexing: false,
      selectedModelByRole: {},
      contextProviders: [{ title: "codebase", dependsOnIndexing: true }],
    }),
  );

  expect(status).toEqual({
    willIndex: false,
    reason: "組み込みモデルがありません",
  });
});

test("getCodebaseIndexingStatus returns disabled when no codebase provider or tool exists", () => {
  const status = getCodebaseIndexingStatus(
    makeConfig({
      disableIndexing: false,
      selectedModelByRole: { embed: { title: "embed" } },
      contextProviders: [],
      tools: [],
    }),
  );

  expect(status).toEqual({
    willIndex: false,
    reason: "コードベースのプロバイダー/ツールがありません",
  });
});

test("getCodebaseIndexingStatus accepts the codebase tool as indexing support", () => {
  const status = getCodebaseIndexingStatus(
    makeConfig({
      disableIndexing: false,
      selectedModelByRole: { embed: { title: "embed" } },
      tools: [{ function: { name: "codebase" } }],
    }),
  );

  expect(status).toEqual({ willIndex: true, reason: "" });
});
