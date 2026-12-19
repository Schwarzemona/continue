// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ContextItem, ToolExtras } from "../..";

export type ToolImpl = (
  parameters: Record<string, unknown>,
  extras: ToolExtras,
) => Promise<ContextItem[]>;
