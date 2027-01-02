// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { z } from "zod";
import type { ConfigYaml } from "../schemas/index.js";

export const BLOCK_TYPES = [
  "models",
  "context",
  "mcpServers",
  "rules",
  "prompts",
  "docs",
] as const;
export type BlockType = (typeof BLOCK_TYPES)[number];
export const blockTypeSchema = z.enum(BLOCK_TYPES);

export function getBlockType(block: ConfigYaml): BlockType | undefined {
  if ((block.context?.length ?? 0) > 0) {
    return "context";
  } else if ((block.models?.length ?? 0) > 0) {
    return "models";
  } else if ((block.docs?.length ?? 0) > 0) {
    return "docs";
  } else if ((block.mcpServers?.length ?? 0) > 0) {
    return "mcpServers";
  } else if ((block.rules?.length ?? 0) > 0) {
    return "rules";
  } else if ((block.prompts?.length ?? 0) > 0) {
    return "prompts";
  }
  return undefined;
}
