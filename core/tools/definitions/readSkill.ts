// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { GetTool } from "../..";
import {
  canonicalizeSkills,
  loadMarkdownSkills,
} from "../../config/markdown/loadMarkdownSkills";
import { BUILT_IN_GROUP_NAME, BuiltInToolNames } from "../builtIn";

export const readSkillTool: GetTool = async (params) => {
  const { skills } = await loadMarkdownSkills(params.ide);
  // 一覧の並びを name 整列で固定する。
  // loadMarkdownSkills 側でも正規化しているが、説明欄はプロンプトキャッシュの
  // 接頭辞になるため、ここで再度正規化して FS 列挙順から完全に切り離す。
  const listedSkills = canonicalizeSkills(skills);
  return {
    type: "function",
    displayTitle: "Read Skill",
    wouldLikeTo: "{{{ skillName }}}を参照します",
    isCurrently: "{{{ skillName }}}を参照中",
    hasAlready: "{{{ skillName }}}の参照に成功",
    hasFailed: "{{{ skillName }}}の参照に失敗",
    hasCanceled: "スキルの参照を中止しました",
    readonly: true,
    isInstant: true,
    group: BUILT_IN_GROUP_NAME,
    function: {
      name: BuiltInToolNames.ReadSkill,
      description: `
スキルの内容を返します。descriptionに当てはまるタイミングには、そのスキルを必ず読みます。利用可能なスキル: 
${listedSkills
  .map((skill) => `\nname: ${skill.name}\ndescription: ${skill.description}\n`)
  .join("")}`,
      parameters: {
        type: "object",
        required: ["skillName"],
        properties: {
          skillName: {
            type: "string",
            description:
              "読むスキルの名前。利用可能なスキルの名前と一致する必要があります。",
          },
        },
      },
    },
  };
};
