// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ILLM } from "../..";
import { countTokensAsync } from "../../llm/countTokens";
import { ContinueError, ContinueErrorReason } from "../../util/errors";

export async function throwIfFileExceedsReadTokenLimit(
  content: string,
  model: ILLM | null,
) {
  if (model) {
    const tokens = await countTokensAsync(content, model.title);
    // 読み取りは窓の 1/10 まで。自動圧縮の閾値(0.9)に対し、1 回の読みで逼迫させない上限
    const tokenLimit = model.contextLength / 10;
    if (tokens > tokenLimit) {
      throw new ContinueError(
        ContinueErrorReason.FileTooLarge,
        `読み込む予定の範囲が${tokens}トークンと制限の${tokenLimit}トークンより大きいです`,
      );
    }
  }
}
