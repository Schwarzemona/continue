// File name: readGrepFile.ts
// © 2026 Schwarzemona All rights reserved.
import type { ToolImpl } from ".";
import type { ContextItem } from "../..";
import { getStringArg } from "../parseArgs";
import { readFileOrThrow } from "./readFileContent";
import { throwIfFileExceedsReadTokenLimit } from "./readFileLimit";
import { resolveFileUri } from "./resolveFileUri";

export const readGrepFileImpl: ToolImpl = async (args, extras) => {
  const filepath = getStringArg(args, "filepath");
  const pattern = getStringArg(args, "pattern");

  let regex: RegExp;
  try {
    regex = new RegExp(pattern);
  } catch {
    return [
      {
        name: "検索エラー",
        description: "無効な正規表現パターン",
        content: `無効な正規表現パターンのため検索に失敗しました: ${pattern}`,
      },
    ];
  }

  const fileUri = await resolveFileUri(extras.ide, filepath);
  const fileContent = await readFileOrThrow(extras.ide, fileUri, filepath);

  const matchedLines: string[] = [];
  const lines = fileContent.split("\n");
  for (let i = 0; i < lines.length; i++) {
    if (regex.test(lines[i])) {
      matchedLines.push(`${i + 1}: ${lines[i]}`);
    }
  }

  const contextItems: ContextItem[] = [];
  if (matchedLines.length === 0) {
    contextItems.push({
      name: "検索結果",
      description: `read_grep_file: ${filepath}`,
      content: "一致する項目が見つかりませんでした",
    });
    return contextItems;
  }

  const matchedContent = matchedLines.join("\n");
  await throwIfFileExceedsReadTokenLimit(
    matchedContent,
    extras.config.selectedModelByRole.chat,
  );

  // uri をあえて付与しない: クリック時は実ファイルへ開くのではなく
  // showVirtualFile でこの検索結果(ツールが受け取った内容)を表示させる
  contextItems.push({
    name: "検索結果",
    description: `一致した行 (${matchedLines.length}件)`,
    content: matchedContent,
  });

  return contextItems;
};
