// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { createRuleMarkdown } from "@continuedev/config-yaml";
import type { ToolImpl } from ".";
import type { RuleWithSource } from "../..";
import { createRuleFilePath } from "../../config/markdown/utils";
import {
  getBooleanArg,
  getOptionalStringArg,
  getOptionalStringOrStringArrayArg,
  getStringArg,
} from "../parseArgs";

export type CreateRuleBlockArgs = Pick<
  Required<RuleWithSource>,
  "rule" | "name"
> &
  Pick<RuleWithSource, "globs" | "regex" | "description" | "alwaysApply">;

export const createRuleBlockImpl: ToolImpl = async (args, extras) => {
  const name = getStringArg(args, "name");
  const rule = getStringArg(args, "rule");

  const description = getOptionalStringArg(args, "description");
  // globs/regex は glob・regex を並べられるため string[] も受理する。
  const regex = getOptionalStringOrStringArrayArg(args, "regex");
  const globs = getOptionalStringOrStringArrayArg(args, "globs");
  const alwaysApply = getBooleanArg(args, "alwaysApply", false);

  const fileContent = createRuleMarkdown(name, rule, {
    alwaysApply,
    description,
    globs,
    regex,
  });

  const [localContinueDir] = await extras.ide.getWorkspaceDirs();
  const ruleFilePath = createRuleFilePath(localContinueDir, name);

  await extras.ide.writeFile(ruleFilePath, fileContent);
  await extras.ide.openFile(ruleFilePath);

  return [
    {
      name: "新しいルールブロック",
      description: description || "",
      uri: {
        type: "file",
        value: ruleFilePath,
      },
      content: `ルールが正常に作成されました`,
    },
  ];
};
