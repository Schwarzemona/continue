// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ContextItem, ToolExtras } from "../..";

// ツール引数はモデル由来の外部入力。値の型は各実装が parseArgs の
// ヘルパーや typeof で検証する前提で、Record<string, unknown> とする。
export type ToolImpl = (
  parameters: Record<string, unknown> | undefined,
  extras: ToolExtras,
) => Promise<ContextItem[]>;
