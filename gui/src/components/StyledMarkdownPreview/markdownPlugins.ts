// File name: markdownPlugins.ts
// © 2026 Schwarzemona All rights reserved.
import type { Root as HastRoot } from "hast";
import type { Root as MdastRoot } from "mdast";
import { visit } from "unist-util-visit";

type HProperties = Record<string, unknown>;

/**
 * mdast の code ノードに、UI 側で必要とする data-* ハッシュプロパティを付与する。
 * - data-islastcodeblock: 最後のコードブロックかどうか
 * - data-codeblockcontent: コード本文（ツールバーで再利用）
 * - data-relativefilepath / range: コードブロックのフェンス info string から抽出
 *
 * 旧実装(react-remark ベース)では empty source で tree.children が空のとき
 * lastNode が undefined となり throw していた（onError で握りつぶされていた）。
 * React 19 互換のため react-markdown へ移行した結果エラーが表面化するので、
 * オプションチェーンでガードする。
 */
export function annotateCodeNodes() {
  return (tree: MdastRoot) => {
    // 空の tree では末尾要素が存在しない（添字アクセスの型は undefined を含まない）
    const lastNode = tree.children[tree.children.length - 1] as
      MdastRoot["children"][number] | undefined;
    const lastCodeNode = lastNode?.type === "code" ? lastNode : null;

    visit(tree, "code", (node) => {
      if (node.lang === undefined || node.lang === null || node.lang === "") {
        node.lang = "";
      } else if (node.lang.includes(".")) {
        node.lang = node.lang.split(".").slice(-1)[0];
      }

      const data = (node.data ??= {}) as { hProperties?: HProperties };
      data.hProperties ??= {};

      data.hProperties["data-islastcodeblock"] = lastCodeNode === node;
      data.hProperties["data-codeblockcontent"] = node.value;

      if (node.meta !== undefined && node.meta !== null && node.meta !== "") {
        const meta = node.meta.split(" ");
        data.hProperties["data-relativefilepath"] = meta[0];
        data.hProperties.range = meta[1];
      }
    });
  };
}

/** rehype 段階で <pre> ごとに data-codeblockindex を付与する。 */
export function indexCodeBlocks() {
  let codeBlockIndex = 0;
  return (tree: HastRoot) => {
    visit(tree, { tagName: "pre" }, (node) => {
      node.properties = { "data-codeblockindex": codeBlockIndex };
      codeBlockIndex++;
    });
  };
}
