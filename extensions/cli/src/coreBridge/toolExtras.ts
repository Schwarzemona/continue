// File name: toolExtras.ts
// © 2026 Schwarzemona All rights reserved.
/**
 * core のツール実装（`ToolImpl`）を CLI の `Tool.run` から呼ぶための足場。
 *
 * core 側は `extras: ToolExtras`（ide / llm / fetch / tool / config）を必要とするが、
 * CLI は core の `ConfigHandler` を起動していないため、必要最小限の extras をここで組み立てる。
 */
import type {
  ContextItem,
  ContinueConfig,
  ILLM,
  RuleWithSource,
  Tool as CoreTool,
  ToolExtras,
} from "core/index.js";
import type { ReadTokenLimitModel } from "core/tools/implementations/readFileLimit.js";
import { GlobalContext } from "core/util/GlobalContext.js";

import {
  parseEnvNumber,
  truncateOutputFromEnd,
} from "../util/truncateOutput.js";

import type { CliIde } from "./cliIde.js";
import { getCliIde } from "./cliIde.js";
import { getCliChatModelInfo } from "./chatModel.js";

/** core のツール実装関数の形（`core/tools/implementations` の ToolImpl と同じ） */
export type CoreToolImpl = (
  args: Record<string, unknown>,
  extras: ToolExtras,
) => Promise<ContextItem[]>;

export const DEFAULT_CORE_TOOL_MAX_OUTPUT_CHARS = 20_000;

export function getCoreToolMaxOutputChars(): number {
  return parseEnvNumber(
    process.env.CONTINUE_CLI_CORE_TOOL_MAX_OUTPUT_LENGTH,
    DEFAULT_CORE_TOOL_MAX_OUTPUT_CHARS,
  );
}

export interface CoreToolExtrasParams {
  /** core のツール定義。表示名やポリシー判定に使われる */
  tool: CoreTool;
  toolCallId?: string;
  ide?: CliIde;
  /**
   * core の「読み込みが大きすぎる」判定（contextLength/32 トークン）に使う最小情報。
   * 未指定なら `getCliChatModelInfo()` が ModelService から取得し、取得できなければ判定は省略される。
   */
  tokenLimitModel?: ReadTokenLimitModel | null;
  /** core の partial output を CLI のチャット履歴へ書き戻すための回调 */
  onPartialOutput?: ToolExtras["onPartialOutput"];
  /**
   * core の `request_rule` 実装が `extras.config.rules` から名前検索するルール一覧。
   * 未指定なら空配列（既存のツール実装は rules を参照しない）。
   */
  rules?: RuleWithSource[];
  /**
   * core の `codebase` 実装が `extras.config.selectedModelByRole.embed` /
   * `rerank` として参照する実体化済みモデル。解決は `embedModels.ts` が担当し、
   * 未指定なら未設定として扱う（codebase 側で明示エラーにする）。
   */
  embedModel?: ILLM;
  rerankModel?: ILLM;
}

export interface CliWebSearchSettings {
  webSearchUrl?: string;
  webSearchQueryParam?: string;
}

/**
 * globalContextのsharedConfigからWeb検索設定を読む。
 * GUIの「ウェブ検索」タブと共通の置き場で、CLI側に別の設定手段は持たない。
 */
export function getCliWebSearchSettings(): CliWebSearchSettings {
  // core/dist の .d.ts が ../config/sharedConfig を解決できず error 型に
  // なるため、読む2フィールドだけの形として境界で型付けする
  const sharedConfig =
    new GlobalContext().getSharedConfig() as unknown as CliWebSearchSettings;
  return {
    webSearchUrl: sharedConfig.webSearchUrl,
    webSearchQueryParam: sharedConfig.webSearchQueryParam,
  };
}

export interface CliEmbedModels {
  embed?: ILLM;
  rerank?: ILLM;
}

/**
 * core が読む config の必要分だけを埋める。
 * 現時点でツール実装が参照するのは `selectedModelByRole.chat` / `embed` /
 * `rerank` / `rules` / `experimental.webSearchUrl` /
 * `experimental.webSearchQueryParam` のみ。
 * chat には `ILLM` ではなく token 制限に必要な `title` / `contextLength` だけを入れる
 * （core 側も `ReadTokenLimitModel` 以上の要求はしない）。
 * embed / rerank は codebase 検索が実物の `embed()` / `rerank()` を呼ぶため、
 * 実体化済みの `ILLM` をそのまま入れる。
 */
export function createCliToolConfig(
  tokenLimitModel: ReadTokenLimitModel | null,
  rules: RuleWithSource[] = [],
  webSearch: CliWebSearchSettings = {},
  embedModels: CliEmbedModels = {},
): ContinueConfig {
  return {
    selectedModelByRole: {
      chat: tokenLimitModel ?? undefined,
      embed: embedModels.embed,
      rerank: embedModels.rerank,
    },
    rules,
    contextProviders: [],
    experimental: {
      webSearchUrl: webSearch.webSearchUrl,
      webSearchQueryParam: webSearch.webSearchQueryParam,
    },
  } as unknown as ContinueConfig;
}

/**
 * codebase ツールなど、CLI 側に未接続の LLM を要求された場面で明示的に失敗させる。
 * ただし `title` / `contextLength` は実値を返す。codebase の retrieval は
 * `llm.contextLength` から取得件数を決めるため、0 を返すと検索が常に
 * 「結果なし」になってしまう。チャットモデル未取得時は既定値で受ける。
 */
const DEFAULT_LLM_CONTEXT_LENGTH = 32_768;

function createUnavailableLlm(
  tokenLimitModel: ReadTokenLimitModel | null,
): ILLM {
  const fail = (): never => {
    throw new Error(
      "このツールは CLI で LLM 接続を必要とします。現在の CLI 設定では利用できません",
    );
  };
  // ReadTokenLimitModel は core/dist の .d.ts 未解決で error 型のため unknown で受ける
  const title: unknown = tokenLimitModel?.title;
  const contextLength: unknown = tokenLimitModel?.contextLength;
  return new Proxy(
    {
      title: typeof title === "string" ? title : "unavailable",
      contextLength:
        typeof contextLength === "number"
          ? contextLength
          : DEFAULT_LLM_CONTEXT_LENGTH,
    } as ILLM,
    {
      get(target, prop) {
        if (prop in target && (prop === "title" || prop === "contextLength")) {
          return target[prop];
        }
        return fail;
      },
    },
  );
}

export function createCoreToolExtras(params: CoreToolExtrasParams): ToolExtras {
  const tokenLimitModel = params.tokenLimitModel ?? getCliChatModelInfo();
  return {
    ide: params.ide ?? getCliIde(),
    // token 制限の情報とは別。本物の LLM 接続は CLI に無い為、メソッド参照で明示失敗する
    llm: createUnavailableLlm(tokenLimitModel),
    fetch,
    tool: params.tool,
    toolCallId: params.toolCallId,
    onPartialOutput: params.onPartialOutput,
    config: createCliToolConfig(
      tokenLimitModel,
      params.rules,
      getCliWebSearchSettings(),
      { embed: params.embedModel, rerank: params.rerankModel },
    ),
  };
}

/**
 * core の `ContextItem[]` を CLI の文字列出力へ寄せる。
 * 1件のときは本文だけ、複数件のときは見出し（`name`）を付けて区切る。
 */
export function formatCoreContextItems(items: ContextItem[]): string {
  const sections = items.map((item) => {
    const header = item.name ? item.name : "";
    return header ? `[${header}]\n${item.content}` : item.content;
  });
  return sections.join("\n\n");
}

/** core 実装を実行し、CLI の出力上限を適用した文字列を返す */
export async function runCoreToolImpl(
  impl: CoreToolImpl,
  args: Record<string, unknown>,
  params: CoreToolExtrasParams,
): Promise<string> {
  const items = await impl(args, createCoreToolExtras(params));
  const combined = formatCoreContextItems(items);
  return truncateOutputFromEnd(
    combined,
    getCoreToolMaxOutputChars(),
    "tool output",
  ).output;
}
