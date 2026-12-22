// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ToolImpl } from ".";
import {
  canonicalizeSkills,
  loadMarkdownSkills,
} from "../../config/markdown/loadMarkdownSkills";
import { ContinueError, ContinueErrorReason } from "../../util/errors";
import { getStringArg } from "../parseArgs";

export const readSkillImpl: ToolImpl = async (args, extras) => {
  const skillName = getStringArg(args, "skillName");

  const { skills } = await loadMarkdownSkills(extras.ide);

  const skill = skills.find((s) => s.name === skillName);

  if (!skill) {
    // 一覧と同じ名前の順で提示する（同名の先頭 1 件を残すのも一覧と同じ規則）
    const availableSkills = canonicalizeSkills(skills)
      .map((s) => s.name)
      .join(", ");
    throw new ContinueError(
      ContinueErrorReason.SkillNotFound,
      `「${skillName}」が見つかりません。利用可能なスキル: ${availableSkills || "なし"}`,
    );
  }

  let content = skill.content;

  if (skill.files.length > 0) {
    content += `\n
## サポートファイル
スキルディレクトリ:
${skill.files.join("\n")}

必要に応じてread_fileツールを使用してこれらのファイルにアクセスしてください。`;
  }

  return [
    {
      name: `スキル: ${skill.name}`,
      description: skill.description,
      content,
      uri: {
        type: "file",
        value: skill.path,
      },
    },
  ];
};
