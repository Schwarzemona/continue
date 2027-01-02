// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import * as YAML from "yaml";

import { getLastNPathParts } from "../util/uri";

export function parsePromptFile(
  path: string,
  content: string,
): {
  name: string;
  description: string;
  systemMessage: string | undefined;
  prompt: string;
  version: number;
} {
  const parts = content.split("\n---\n");
  let preambleRaw = parts[0] ?? "";
  let prompt: string | undefined = parts.at(1);
  if (prompt === undefined) {
    prompt = preambleRaw;
    preambleRaw = "";
  }

  // YAML の前文は外部入力のため unknown で受け、型が合う項目だけ採用する。
  const parsed: unknown = YAML.parse(preambleRaw);
  const preamble: Record<string, unknown> =
    typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  const name =
    typeof preamble.name === "string" && preamble.name !== ""
      ? preamble.name
      : (getLastNPathParts(path, 1).split(".prompt")[0] ?? "");
  const description =
    typeof preamble.description === "string" ? preamble.description : name;
  const version = typeof preamble.version === "number" ? preamble.version : 2;

  let systemMessage: string | undefined = undefined;
  if (prompt.includes("<system>")) {
    systemMessage = prompt.split("<system>")[1].split("</system>")[0].trim();
    prompt = prompt.split("</system>")[1].trim();
  }

  return { name, description, systemMessage, prompt, version };
}
