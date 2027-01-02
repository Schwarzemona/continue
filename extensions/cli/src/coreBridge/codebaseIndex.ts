// File name: codebaseIndex.ts
// © 2026 Schwarzemona All rights reserved.
/**
 * Codebase 検索の索引（`~/.continue/index/` の LanceDB + sqlite）を
 * CLI 単体で作成・更新する。
 *
 * - 索引の実体は VSCode 側と同じ `CodebaseIndexer` が作るもの。
 *   保存場所・形式・artifactId（embed モデルの embeddingId 由来）が
 *   共通なので、VSCode で作成済みの索引を CLI が読み、CLI で更新した
 *   索引を VSCode が読む、という共有ができる。
 * - `CodebaseIndexer` は本来 core の `ConfigHandler` 駆動で、初期化時に
 *   設定更新を受けて自動で索引作成を始める。CLI は ConfigHandler を
 *   起動していないため、最小限の偽 ConfigHandler を渡す。初期化時の
 *   `loadConfig` では codebase ツールを含めない設定を返して自動開始を
 *   抑止し、明示的な `refreshCodebaseIndex` の完了を待てる形にする。
 *   以後の `loadConfig`（索引対象の判定）では codebase ツール入りの
 *   設定を返す。
 * - 索引モジュールは sqlite3 / vectordb のネイティブ依存を引くため、
 *   静的 import せず実行時に動的 import する。読み込みに失敗した場合は
 *   例外として投げ、呼び出し側が「結果なし」ではない明示エラーに変換する。
 * - 更新はセッション初回の Codebase 呼び出しでのみ行い、以降は再利用する。
 *   全ファイル走査を毎回行うと大きなリポジトリでツール呼び出しが重くなるため。
 *   セッション中のファイル変更は次回セッション（または VSCode 側の更新）で反映される。
 */
import type {
  ContinueConfig,
  ILLM,
  IndexingProgressUpdate,
  Tool,
} from "core/index.js";
import type { CodebaseIndexer as CodebaseIndexerClass } from "core/indexing/CodebaseIndexer.js";
import { codebaseTool as coreCodebaseTool } from "core/tools/definitions/codebaseTool.js";

import type { CliIde } from "./cliIde.js";
import { createCliToolConfig } from "./toolExtras.js";

export interface EnsureCodebaseIndexParams {
  ide: CliIde;
  embed: ILLM;
  rerank?: ILLM;
}

/** 索引モジュールの読み込み・更新に失敗したことを表す */
export class CodebaseIndexError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "CodebaseIndexError";
  }
}

function buildIndexerConfig(
  embed: ILLM,
  rerank: ILLM | undefined,
  includeCodebaseTool: boolean,
): ContinueConfig {
  const config = createCliToolConfig(null, [], {}, { embed, rerank });
  // core/dist の .d.ts が ../.. を解決できず error 型になるため境界で型付けする
  const codebaseTool: unknown = coreCodebaseTool;
  // CodebaseIndexer は config.tools に codebase が含まれる場合に
  // embeddings + chunk 索引を作る（VSCode 側と同じ判定）。
  return {
    ...config,
    tools: includeCodebaseTool ? [codebaseTool as Tool] : [],
  };
}

async function refreshIndexOnce(
  params: EnsureCodebaseIndexParams,
): Promise<void> {
  const { ide, embed, rerank } = params;

  let CodebaseIndexer: typeof CodebaseIndexerClass;
  try {
    ({ CodebaseIndexer } = await import("core/indexing/CodebaseIndexer.js"));
  } catch (error) {
    throw new CodebaseIndexError(
      "索引モジュール（sqlite3 / vectordb のネイティブ依存）を読み込めませんでした",
      { cause: error },
    );
  }

  let loadCount = 0;
  const configHandler = {
    loadConfig: () => {
      loadCount += 1;
      // 初回（CodebaseIndexer 初期化時）は自動開始を抑止し、
      // 明示的な refresh の完了を待つ。以後は索引対象入りの設定を返す。
      const config = buildIndexerConfig(embed, rerank, loadCount > 1);
      return Promise.resolve({ config, errors: [] });
    },
    onConfigUpdate: () => {},
  };

  const indexer = new CodebaseIndexer(configHandler as never, ide);
  await indexer.initPromise;

  const workspaceDirs = await ide.getWorkspaceDirs();
  await indexer.refreshCodebaseIndex(workspaceDirs);

  // 同上（.d.ts の ../index.js 未解決）で error 型になるため境界で型付けする
  const state =
    indexer.currentIndexingState as unknown as IndexingProgressUpdate;
  if (state.status === "failed") {
    throw new CodebaseIndexError(
      `索引の作成・更新に失敗しました: ${state.desc}`,
    );
  }
}

// セッション内で索引更新を一度だけ行うためのメモ化。
// キーはワークスペースと embed モデルの同一性（embeddingId）。
const ensuredIndexes = new Map<string, Promise<void>>();

/** テスト用にメモ化を空にする */
export function clearEnsuredCodebaseIndexes(): void {
  ensuredIndexes.clear();
}

export async function ensureCodebaseIndex(
  params: EnsureCodebaseIndexParams,
): Promise<void> {
  const workspaceDirs = await params.ide.getWorkspaceDirs();
  const embedId = params.embed.embeddingId;
  const key = `${workspaceDirs.join(",")}::${embedId}`;
  let ensured = ensuredIndexes.get(key);
  if (!ensured) {
    ensured = refreshIndexOnce(params).catch((error: unknown) => {
      // 失敗はメモ化しない。設定や接続を直した後の再試行を許す。
      ensuredIndexes.delete(key);
      throw error;
    });
    ensuredIndexes.set(key, ensured);
  }
  return ensured;
}
