// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { PromptTemplateFunction } from "../../..";
import { dedent } from "../../../util";

export const EDIT_SYSTEM_PROMPT = dedent`
  userの要求を満たすコードを出力してください。
  userは、ファイル内のコードの一区間を書き換えることを求めています。
  自然言語を出力してはいけません。コードの変更のみを出力してください。
  コードをコードブロックで囲んだり、解説を加えたりしてはいけません。
  インデントを崩したりしてはいけません。
`;

export const APPLY_SYSTEM_PROMPT = dedent`
  提案された編集を元のコードに適用し、修正後の完全なファイルを出力してください。
  - コードのみを出力してください。説明、要約、変更の説明はしないでください。
  - 変更のために修正が必要な場合を除き、既存のコメントはそのまま残してください。
  - 変更のないコードはすべてそのまま完全に保持してください。
`;

const gptInsertionEditPrompt: PromptTemplateFunction = (_, otherData) => {
  return [
    {
      role: "system",
      content: `${EDIT_SYSTEM_PROMPT}\n\n${dedent`
        \`\`\`${otherData.language}
        ${otherData.prefix}[BLANK]${otherData.codeToEdit}${otherData.suffix}
        \`\`\`

        上記は、userが現在編集しているファイルのコードです。userのカーソルは[BLANK]の位置にあります。
      `}`,
    },
    {
      role: "user",
      content: otherData.userInput,
    },
  ];
};

const gptFullFileEditPrompt: PromptTemplateFunction = (_, otherData) => {
  return [
    {
      role: "system",
      content: `${EDIT_SYSTEM_PROMPT}\n\n${dedent`
        \`\`\`${otherData.language}
        ${otherData.codeToEdit}
        \`\`\`

        上記のファイルを、userの要求に対応するように書き直してください。
      `}`,
    },
    {
      role: "user",
      content: otherData.userInput,
    },
  ];
};

export const gptEditPrompt: PromptTemplateFunction = (history, otherData) => {
  // Record の添字アクセスは型上 string を返すが、キーが無ければ実行時に
  // undefined になるため、型を正直にして防御を残す
  const { codeToEdit, prefix, suffix } = otherData as Record<
    string,
    string | undefined
  >;
  if (codeToEdit?.trim().length === 0) {
    return gptInsertionEditPrompt(history, otherData);
  } else if (prefix?.trim().length === 0 && suffix?.trim().length === 0) {
    return gptFullFileEditPrompt(history, otherData);
  }

  const systemParts: string[] = [];

  if (prefix !== undefined && prefix.trim().length > 0) {
    systemParts.push(dedent`
      これはファイルの前置部分です：
      \`\`\`${otherData.language}
      ${otherData.prefix}
      \`\`\`
    `);
  }

  if (suffix !== undefined && suffix.trim().length > 0) {
    systemParts.push(dedent`
      これはファイルの後置部分です：
      \`\`\`${otherData.language}
      ${otherData.suffix}
      \`\`\`
    `);
  }

  systemParts.push(dedent`
    これは書き換えるべきコードです：
    \`\`\`${otherData.language}
    ${otherData.codeToEdit}
    \`\`\`
  `);

  return [
    {
      role: "system",
      content: `${EDIT_SYSTEM_PROMPT}\n\n${systemParts.join("\n\n")}`,
    },
    {
      role: "user",
      content: otherData.userInput,
    },
  ];
};

export const defaultApplyPrompt: PromptTemplateFunction = (
  _history,
  otherData,
) => {
  return [
    {
      role: "system",
      content: `${APPLY_SYSTEM_PROMPT}\n\n${dedent`
        元のコード：
        \`\`\`
        ${otherData.original_code}
        \`\`\`
      `}`,
    },
    {
      role: "user",
      content: otherData.new_code,
    },
  ];
};
