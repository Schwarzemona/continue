// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import {
  extractBase64FromDataUrl as extractBase64FromDataUrlFromAdapter,
  parseDataUrl as parseDataUrlFromAdapter,
} from "@continuedev/openai-adapters";

export function canParseUrl(url: string): boolean {
  const canParse = (URL as { canParse?: unknown }).canParse;
  if (typeof canParse === "function") {
    return (canParse as (url: string) => boolean).call(URL, url);
  }
  try {
    new URL(url);
    return true;
  } catch (_e) {
    return false;
  }
}

export const parseDataUrl = parseDataUrlFromAdapter;
export const extractBase64FromDataUrl = extractBase64FromDataUrlFromAdapter;
