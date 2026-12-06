// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { PromptTemplateFunction } from "../../..";
import { dedent } from "../../../util";

const gptInsertionEditPrompt: PromptTemplateFunction = (_, otherData) => {
  return dedent`
    \`\`\`${otherData.language}
    ${otherData.prefix}[BLANK]${otherData.codeToEdit}${otherData.suffix}
    \`\`\`

    上記は、ユーザーが現在編集しているファイルのコードです。ユーザーのカーソルは「[BLANK]」の位置にあります。ユーザーは、「[BLANK]」を以下のリクエストを満たすコードで埋めることを求めています：

    "${otherData.userInput}"

    このコードを生成してください。出力は「[BLANK]」を置き換えるコードのみとしてください。前置部分や後置部分を繰り返したり、自然言語による説明を加えたり、インデントを崩したりしてはいけません。以下が「[BLANK]」を置き換えるコードです：`;
};

const gptFullFileEditPrompt: PromptTemplateFunction = (_, otherData) => {
  return dedent`
    \`\`\`${otherData.language}
    ${otherData.codeToEdit}
    \`\`\`

    上記のファイルを、以下のリクエストに対応するように書き直してください：

    ${otherData.userInput}

    ファイル全体を、自然言語による説明なしで書き直してください。コードをコードブロックで囲んだり、解説を加えたりしてはいけません。`;
};

export const gptEditPrompt: PromptTemplateFunction = (history, otherData) => {
  if (otherData?.codeToEdit?.trim().length === 0) {
    return gptInsertionEditPrompt(history, otherData);
  } else if (
    otherData?.prefix?.trim().length === 0 &&
    otherData?.suffix?.trim().length === 0
  ) {
    return gptFullFileEditPrompt(history, otherData);
  }

  const paragraphs = [
    "ユーザーは、ファイル内のコードの一区間を書き換えることを求めています。",
  ];

  if (otherData.prefix?.trim().length > 0) {
    paragraphs.push(dedent`
        これはファイルの前置部分です：
        \`\`\`${otherData.language}
        ${otherData.prefix}
        \`\`\``);
  }

  if (otherData.suffix?.trim().length > 0) {
    paragraphs.push(dedent`
        これはファイルの後置部分です：
        \`\`\`${otherData.language}
        ${otherData.suffix}
        \`\`\``);
  }

  paragraphs.push(dedent`
        これは書き換えるべきコードです：
        \`\`\`${otherData.language}
        ${otherData.codeToEdit}
        \`\`\`

        ユーザーのリクエストは次の通りです： "${otherData.userInput}"

        自然言語を出力してはいけません。コードの変更のみを出力してください。

        以下が書き換え後のコードです：`);

  return paragraphs.join("\n\n");
};

export const defaultApplyPrompt: PromptTemplateFunction = (
  _history,
  otherData,
) => {
  return dedent`
    元のコード：
    \`\`\`
    ${otherData.original_code}
    \`\`\`

    提案された編集：
    \`\`\`
    ${otherData.new_code}
    \`\`\`

    提案された編集を元のコードに適用し、修正後の完全なファイルを出力してください。
    - コードのみを出力してください。説明、要約、変更の説明はしないでください。
    - 変更のために修正が必要な場合を除き、既存のコメントはそのまま残してください。
    - 変更のないコードはすべてそのまま完全に保持してください。`;
};
