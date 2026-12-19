// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { parse } from "partial-json";

export function incrementalParseJson(raw: string): [boolean, unknown] {
  try {
    return [true, JSON.parse(raw)];
  } catch (e) {
    try {
      return [false, parse(raw)];
    } catch (e2) {
      return [false, {}];
    }
  }
}
