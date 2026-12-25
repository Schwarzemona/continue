// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
// web-tree-sitter 0.27 renamed `SyntaxNode` to `Node`.
import type { Node as SyntaxNode } from "web-tree-sitter";

export function findInAst(
  node: SyntaxNode,
  criterion: (node: SyntaxNode) => boolean,
  shouldRecurse: (node: SyntaxNode) => boolean = () => true,
): SyntaxNode | null {
  const stack = [node];
  while (stack.length > 0) {
    // 引数 `node` を shadow しないよう、走査中は current と呼ぶ。
    const current = stack.pop();
    if (current === undefined) {
      break;
    }
    if (criterion(current)) {
      return current;
    }

    if (shouldRecurse(current)) {
      stack.push(...current.children);
    }
  }
  return null;
}
