// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { RuleMetadata } from "../..";
import { getLastNPathParts } from "../../util/uri";

export function getRuleDisplayName(rule: RuleMetadata): string {
  if (rule.name !== undefined && rule.name !== "") {
    return rule.name;
  }
  return getRuleSourceDisplayName(rule);
}

export function getRuleSourceDisplayName(rule: RuleMetadata): string {
  switch (rule.source) {
    case ".continuerules":
      return "プロジェクトルール";
    case "default-chat":
      return "会話モードシステムプロンプト";
    case "default-plan":
      return "計画モードシステムプロンプト";
    case "default-agent":
      return "自律モードシステムプロンプト";
    case "json-systemMessage":
      return "システムメッセージ(JSON)";
    case "model-options-agent":
      return "ベースシステムエージェントメッセージ";
    case "model-options-plan":
      return "ベースシステムプランメッセージ";
    case "model-options-chat":
      return "ベースシステム会話メッセージ";
    case "agentFile":
      if (rule.sourceFile !== undefined && rule.sourceFile !== "") {
        return getLastNPathParts(rule.sourceFile, 2);
      }
      return "エージェントファイル";

    case "colocated-markdown":
      if (rule.sourceFile !== undefined && rule.sourceFile !== "") {
        return getLastNPathParts(rule.sourceFile, 2);
      }
      return "rules.md";

    case "rules-block":
      return "ルールブロック";
    default:
      return rule.source;
  }
}
