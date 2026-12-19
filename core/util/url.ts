// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import {
  extractBase64FromDataUrl as extractBase64FromDataUrlFromAdapter,
  parseDataUrl as parseDataUrlFromAdapter,
} from "@continuedev/openai-adapters";

export function canParseUrl(url: string): boolean {
  if ((URL as Record<string, unknown>)?.canParse) {
    return (URL as Record<string, unknown>).canParse(url);
  }
  try {
    new URL(url);
    return true;
  } catch (e) {
    return false;
  }
}

export const parseDataUrl = parseDataUrlFromAdapter;
export const extractBase64FromDataUrl = extractBase64FromDataUrlFromAdapter;
