// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
// File name: writeChecklist.ts
// © 2026 Schwarzemona All rights reserved.
/**
 * CLI の `Checklist` は core の `write_checklist` 定義・実装を使う。
 * 既存の `Task list status:` 出力は TUI/ヘッドレスでの表示互換として維持する。
 */
import { writeChecklistTool as coreWriteChecklistTool } from "core/tools/definitions/writeChecklist.js";
import {
  normalizeChecklist,
  writeChecklistImpl,
} from "core/tools/implementations/writeChecklist.js";

import { createCoreToolExtras } from "../coreBridge/toolExtras.js";

import {
  asCoreTool,
  asCoreToolImpl,
  coreToolParameters,
} from "./coreBoundary.js";
import type { Tool } from "./types.js";

const coreTool = asCoreTool(coreWriteChecklistTool);

export const writeChecklistTool: Tool = {
  name: "Checklist",
  displayName: "Checklist",
  description: coreTool.function.description ?? "",
  parameters: coreToolParameters(coreTool),
  readonly: coreTool.readonly,
  isBuiltIn: true,
  preprocess: async (args: { checklist?: string }) => {
    return {
      preview: [
        {
          type: "checklist" as const,
          content: normalizeChecklist(args.checklist ?? ""),
        },
      ],
      args,
    };
  },
  run: async (args: { checklist?: string }): Promise<string> => {
    const items = await asCoreToolImpl(writeChecklistImpl)(
      { checklist: args.checklist ?? "" },
      createCoreToolExtras({
        tool: coreTool,
      }),
    );

    const first = items.at(0);
    return `Task list status:\n${first?.content ?? args.checklist ?? ""}`;
  },
};
