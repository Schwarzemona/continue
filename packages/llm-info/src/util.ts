// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { LlmInfo } from "./types.js";

export function llms(
  provider: string,
  infos: Omit<LlmInfo, "provider">[],
): LlmInfo[] {
  return infos.map((info) => ({
    ...info,
    provider,
  }));
}
