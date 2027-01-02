// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { IDE, Position } from "../..";
import type { AutocompleteCodeSnippet } from "../../autocomplete/snippets/types";
import type { GetLspDefinitionsFunction } from "../../autocomplete/types";
import type { ConfigHandler } from "../../config/ConfigHandler";
import { NextEditProvider } from "../NextEditProvider";
import type { RecentlyEditedRange } from "../types";
import { getAutocompleteContext } from "./autocompleteContextFetching";

const randomNumberBetween = (min: number, max: number) => {
  min = Math.ceil(min); // Ensure min is an integer
  max = Math.floor(max); // Ensure max is an integer
  return Math.floor(Math.random() * (max - min + 1)) + min;
};

interface ProcessNextEditDataParams {
  filePath: string;
  beforeContent: string;
  afterContent: string;
  cursorPosBeforeEdit: Position;
  cursorPosAfterPrevEdit: Position;
  ide: IDE;
  configHandler: ConfigHandler;
  getDefinitionsFromLsp: GetLspDefinitionsFunction;
  recentlyEditedRanges: RecentlyEditedRange[];
  recentlyVisitedRanges: AutocompleteCodeSnippet[];
  workspaceDir?: string;
  modelNameOrInstance?: string | undefined;
}

export const processNextEditData = async ({
  filePath,
  beforeContent,
  afterContent: _afterContent,
  cursorPosBeforeEdit,
  cursorPosAfterPrevEdit: _cursorPosAfterPrevEdit,
  ide,
  configHandler,
  getDefinitionsFromLsp,
  recentlyEditedRanges,
  recentlyVisitedRanges,
  modelNameOrInstance,
}: ProcessNextEditDataParams) => {
  // ユーザー設定のオートコンプリートモデルを使用する（ベースラインでは "Codestral" が
  // ハードコードされており、モデル未設定時に例外となっていた）
  const { config } = await configHandler.loadConfig();
  const autocompleteModel =
    modelNameOrInstance !== undefined && modelNameOrInstance !== ""
      ? modelNameOrInstance
      : config?.selectedModelByRole.autocomplete;

  // モデルがまったく設定されていない場合は、コンテキスト生成をスキップする。
  // 例外をスローすると nextEdit の編集ごとに unhandled rejection となり、
  // 未捕捉エラー通知が氾濫する（問題5）
  if (
    autocompleteModel === undefined ||
    autocompleteModel === null ||
    autocompleteModel === ""
  ) {
    return;
  }

  const maxPromptTokens = randomNumberBetween(500, 12000);

  try {
    const autocompleteContext = await getAutocompleteContext(
      filePath,
      cursorPosBeforeEdit,
      ide,
      configHandler,
      getDefinitionsFromLsp,
      recentlyEditedRanges,
      recentlyVisitedRanges,
      maxPromptTokens,
      beforeContent,
      autocompleteModel,
    );

    NextEditProvider.getInstance().addAutocompleteContext(autocompleteContext);
  } catch (err) {
    // コンテキスト収集は補助的処理であり、失敗しても編集フローを妨げない
    console.warn("Failed to collect next edit context:", err);
  }
};
