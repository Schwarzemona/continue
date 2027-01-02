// File name: createRuleBlock.ts
// © 2026 Schwarzemona All rights reserved.
/**
 * CLI の `CreateRuleBlock` は core の `create_rule_block` 定義・実装を使う。
 * `.continue/rules/` へルールファイルを作成する書き込みツールのため、
 * 権限ポリシーは Write / Edit 系と同じく通常モードで承認、plan モードで除外
 * （`permissions/defaultPolicies.ts`）。
 * 読む側の `RequestRule` と対になる。
 */
import { createRuleBlock as coreCreateRuleBlock } from "core/tools/definitions/createRuleBlock.js";
import { createRuleBlockImpl } from "core/tools/implementations/createRuleBlock.js";

import { createCoreBackedTool } from "../coreBridge/coreTool.js";
import type { CliIde } from "../coreBridge/cliIde.js";

import { asCoreTool, asCoreToolImpl } from "./coreBoundary.js";
import type { Tool } from "./types.js";

export function buildCreateRuleBlockTool(ide?: CliIde): Tool {
  return createCoreBackedTool({
    coreTool: asCoreTool(coreCreateRuleBlock),
    impl: asCoreToolImpl(createRuleBlockImpl),
    name: "CreateRuleBlock",
    preview: (args) =>
      `ルール作成予定: ${typeof args.name === "string" ? args.name : ""}`,
    ide,
  });
}

export const createRuleBlockCliTool = buildCreateRuleBlockTool();
