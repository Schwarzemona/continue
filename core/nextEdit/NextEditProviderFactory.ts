// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { NEXT_EDIT_MODELS } from "../llm/constants.js";
import type { BaseNextEditModelProvider } from "./providers/BaseNextEditProvider.js";
import { InstinctProvider } from "./providers/InstinctNextEditProvider.js";
import { MercuryCoderProvider } from "./providers/MercuryCoderNextEditProvider.js";
import { selectNextEditModelKind } from "./utils.js";

/**
 * モデル名・プロバイダにかかわらず常になんらかのプロバイダを返す。
 * mercury-coder のみ独自の出力形式（コードブロック抽出・unique token）を要求するため専用プロバイダを使う。
 */
export class NextEditProviderFactory {
  static createProvider(modelName: string): BaseNextEditModelProvider {
    return selectNextEditModelKind(modelName) === NEXT_EDIT_MODELS.MERCURY_CODER
      ? new MercuryCoderProvider()
      : new InstinctProvider();
  }
}
