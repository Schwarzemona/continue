// File name: codebase.ts
// © 2026 Schwarzemona All rights reserved.
/**
 * CLI の `Codebase` は core の `codebase` 定義・実装を使う意味検索ツール。
 *
 * core 実装はそのままでは「embed 未設定・索引なし」でも
 * 「関連ファイルが見つかりませんでした」を返してしまうため、CLI 側で
 * 前段の守りを持つ:
 *
 * 1. embed ロールのモデルが config.yaml に無ければ、設定方法を含む
 *    明示エラーを返す（検索していないことを「存在しない」と誤解させない）。
 * 2. `transformers.js`（VSCode 付属の埋め込み）は CLI では使えないため、
 *    その旨と代替（openai / llama.cpp 等の embed モデル設定）を返す。
 * 3. 索引はセッション初回に `CodebaseIndexer` で作成・更新してから検索する
 *    （`coreBridge/codebaseIndex.ts`）。索引モジュールの読み込みや
 *    更新に失敗した場合も明示エラーにする。
 * 4. ここまで通ったうえでの「結果なし」は、索引を検索した結果として返す。
 *
 * core 実装と索引モジュールは sqlite3 / vectordb のネイティブ依存を引くため、
 * 静的 import せず実行時に動的 import する。ネイティブ依存が無い環境でも
 * CLI の起動や他のツールを壊さないため。
 */
import type { ILLM } from "core/index.js";
import { codebaseTool as coreCodebaseTool } from "core/tools/definitions/codebaseTool.js";

import { getCliIde, type CliIde } from "../coreBridge/cliIde.js";
import {
  ensureCodebaseIndex,
  type EnsureCodebaseIndexParams,
} from "../coreBridge/codebaseIndex.js";
import {
  resolveCliEmbedModels,
  type EmbedModelResolution,
} from "../coreBridge/embedModels.js";
import {
  runCoreToolImpl,
  type CoreToolImpl,
} from "../coreBridge/toolExtras.js";

import {
  asCoreTool,
  asCoreToolImpl,
  coreToolParameters,
} from "./coreBoundary.js";
import type { Tool } from "./types.js";

export interface CodebaseToolDeps {
  ide?: CliIde;
  resolveEmbedModels?: () => Promise<EmbedModelResolution>;
  ensureIndex?: (params: EnsureCodebaseIndexParams) => Promise<void>;
  loadImpl?: () => Promise<CoreToolImpl>;
}

const UNCONFIGURED_MESSAGE = [
  "エラー: Codebase 検索は実行されていません。embed ロールのモデルが未設定のため、索引検索ができません。",
  "これは「関連ファイルが存在しない」という結果ではありません。",
  "config.yaml の models に roles: [embed] のモデルを追加してください。例:",
  "  - name: Embeddings",
  "    provider: openai",
  "    model: text-embedding-3-small",
  "    roles: [embed]",
  "ローカルの埋め込みサーバーを使う場合は provider: llama.cpp（apiBase 指定）なども使えます。",
  "設定するまでは、文字列検索の Search ツールや Glob を使ってください。",
].join("\n");

function unsupportedProviderMessage(provider: string): string {
  return [
    `エラー: Codebase 検索は実行されていません。embed モデルのプロバイダー "${provider}" は CLI では使えません。`,
    "transformers.js は VSCode 付属の埋め込みモデルで、CLI には同梱されていません。",
    "これは「関連ファイルが存在しない」という結果ではありません。",
    "config.yaml の models に、provider: openai / llama.cpp / gemini などで roles: [embed] のモデルを設定してください。",
    "設定するまでは、文字列検索の Search ツールや Glob を使ってください。",
  ].join("\n");
}

function failureMessage(stage: string, error: unknown): string {
  const detail = error instanceof Error ? error.message : String(error);
  const cause =
    error instanceof Error && error.cause instanceof Error
      ? `\n原因: ${error.cause.message}`
      : "";
  return [
    `エラー: Codebase 検索は実行されていません。${stage}に失敗しました: ${detail}${cause}`,
    "これは「関連ファイルが存在しない」という結果ではありません。",
    "embed モデルの接続先・APIキーと、CLI のネイティブ依存（sqlite3 / vectordb）がインストールされているかを確認してください。",
    "代替として、文字列検索の Search ツールや Glob を使ってください。",
  ].join("\n");
}

async function loadCoreCodebaseImpl(): Promise<CoreToolImpl> {
  const { codebaseToolImpl } =
    (await import("core/tools/implementations/codebaseTool.js")) as {
      codebaseToolImpl: unknown;
    };
  return asCoreToolImpl(codebaseToolImpl);
}

export function buildCodebaseTool(deps: CodebaseToolDeps = {}): Tool {
  const resolveEmbedModels =
    deps.resolveEmbedModels ?? (() => resolveCliEmbedModels());
  const ensureIndex = deps.ensureIndex ?? ensureCodebaseIndex;
  const loadImpl = deps.loadImpl ?? loadCoreCodebaseImpl;

  return {
    name: "Codebase",
    displayName: "Codebase",
    description:
      asCoreTool(coreCodebaseTool).function.description ??
      "自然言語で概念・実装箇所・設計意図を探す検索です。",
    parameters: coreToolParameters(asCoreTool(coreCodebaseTool)),
    readonly: true,
    isBuiltIn: true,
    preprocess: async (args: Record<string, unknown>) => {
      const query = typeof args.query === "string" ? args.query : "";
      const truncated = query.length > 50 ? `${query.slice(0, 50)}...` : query;
      return {
        args,
        preview: [
          {
            type: "text" as const,
            content: `コードベース検索予定: "${truncated}"`,
          },
        ],
      };
    },
    run: async (
      args: Record<string, unknown>,
      context?: { toolCallId: string },
    ) => {
      const query = typeof args.query === "string" ? args.query.trim() : "";
      if (!query) {
        return "エラー: Codebase 検索の query が空です。検索したい概念や実装箇所を自然言語で指定してください。";
      }

      const resolution = await resolveEmbedModels();
      if (resolution.status === "unconfigured") {
        return UNCONFIGURED_MESSAGE;
      }
      if (resolution.status === "unsupported-provider") {
        return unsupportedProviderMessage(resolution.provider);
      }
      if (resolution.status === "instantiation-failed") {
        return failureMessage(
          "embed モデルの実体化",
          new Error(resolution.message),
        );
      }

      const ide = deps.ide ?? getCliIde();
      const embed: ILLM = resolution.embed;
      const rerank: ILLM | undefined = resolution.rerank;

      try {
        await ensureIndex({ ide, embed, rerank });
      } catch (error) {
        return failureMessage("索引の作成・更新", error);
      }

      let impl: CoreToolImpl;
      try {
        impl = await loadImpl();
      } catch (error) {
        return failureMessage("検索モジュールの読み込み", error);
      }

      return runCoreToolImpl(
        impl,
        { query },
        {
          tool: asCoreTool(coreCodebaseTool),
          toolCallId: context?.toolCallId,
          ide,
          embedModel: embed,
          rerankModel: rerank,
        },
      );
    },
  };
}

export const codebaseCliTool = buildCodebaseTool();
