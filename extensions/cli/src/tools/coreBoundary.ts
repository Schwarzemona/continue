// File name: coreBoundary.ts
// © 2026 Schwarzemona All rights reserved.
/**
 * core のツール定義・実装を CLI 側で型付けするための境界。
 *
 * `core/dist` の `.d.ts` は `import type { Tool } from "../.."` のような
 * ディレクトリ import を含み、CLI の NodeNext 解決では `core/dist/index.d.ts`
 * （core のビルドでは生成されない）へ辿れないため、定義・実装の型が
 * error 型になる。実体は core 側で `Tool` / `ToolImpl` / `GetTool` として
 * 型付け済みなので、ここで最小限の形を検証してから本来の型として受ける。
 * `src/coreBridge/toolExtras.ts` の sharedConfig 境界と同じ扱い。
 */
import type {
  ConfigDependentToolParams,
  GetTool,
  Tool as CoreTool,
} from "core/index.js";

import type { CoreToolImpl } from "../coreBridge/toolExtras.js";

import type { ToolParametersSchema } from "./types.js";

/** 設定依存で同期生成される core ツール定義（`GetTool` の同期版） */
export type CoreToolFactory = (params: ConfigDependentToolParams) => CoreTool;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** core のツール定義（`Tool`）として受ける。形が違う場合は明示エラーにする */
export function asCoreTool(value: unknown): CoreTool {
  if (!isRecord(value) || !isRecord(value.function)) {
    throw new Error("core ツール定義の形が想定と異なります");
  }
  if (typeof value.function.name !== "string") {
    throw new Error("core ツール定義に function.name がありません");
  }
  return value as unknown as CoreTool;
}

/** core のツール実装（`ToolImpl`）として受ける */
export function asCoreToolImpl(value: unknown): CoreToolImpl {
  if (typeof value !== "function") {
    throw new Error("core ツール実装が関数ではありません");
  }
  return value as CoreToolImpl;
}

/** 設定依存で非同期生成される core ツール定義（`GetTool`）として受ける */
export function asGetCoreTool(value: unknown): GetTool {
  if (typeof value !== "function") {
    throw new Error("core ツール定義の生成関数ではありません");
  }
  return value as GetTool;
}

/** 設定依存で同期生成される core ツール定義として受ける */
export function asCoreToolFactory(value: unknown): CoreToolFactory {
  if (typeof value !== "function") {
    throw new Error("core ツール定義の生成関数ではありません");
  }
  return value as CoreToolFactory;
}

/**
 * core 定義のパラメータ定義を CLI の `ToolParametersSchema` として受ける。
 * core 側の型は `Record<string, any> | undefined` で、未定義の場合は
 * 引数なしとして扱う（従来は undefined のまま保持され、参照側で落ちていた）。
 */
export function coreToolParameters(tool: CoreTool): ToolParametersSchema {
  return (tool.function.parameters ?? {
    type: "object",
    properties: {},
  }) as unknown as ToolParametersSchema;
}
