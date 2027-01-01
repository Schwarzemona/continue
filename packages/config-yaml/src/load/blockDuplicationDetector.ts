// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { BlockType } from "./getBlockType.js";
import { BLOCK_TYPES } from "./getBlockType.js";

// ブロック種別ごとに形が異なるため、重複判定に使うフィールドだけを構造的に受ける
interface DuplicatableBlock {
  name?: string;
  provider?: string;
  params?: { title?: string };
  [key: string]: unknown;
}

export class BlockDuplicationDetector {
  private readonly records: Map<string, Set<string | undefined>>;

  constructor() {
    this.records = new Map();
    for (const blockType of BLOCK_TYPES) {
      this.records.set(blockType, new Set());
    }
  }

  private isRuleDuplicated(rule: string | DuplicatableBlock): boolean {
    if (typeof rule === "string") {
      return this.check(rule, "rules");
    } else {
      return this.check(rule.name, "rules");
    }
  }

  private isContextDuplicated(context: DuplicatableBlock): boolean {
    const key = context.name ?? context.params?.title ?? context.provider;
    return this.check(key, "context");
  }

  private isCommonBlockDuplicated(
    block: DuplicatableBlock,
    blockType: BlockType,
  ): boolean {
    return this.check(block.name, blockType);
  }

  private check(identifier: string | undefined, blockType: BlockType): boolean {
    const seen = this.records.get(blockType);
    if (!seen) {
      return false;
    }
    if (seen.has(identifier)) {
      return true;
    } else {
      seen.add(identifier);
      return false;
    }
  }

  // Check if the name is duplicated within the same blockType
  isDuplicated(
    block: string | DuplicatableBlock | null | undefined,
    blockType: BlockType,
  ): boolean {
    // Not checking any null or undefined object
    if (block === null || block === undefined) {
      return false;
    }

    switch (blockType) {
      case "rules":
        if (this.isRuleDuplicated(block)) {
          return true;
        }
        return false;
      case "context":
        if (this.isContextDuplicated(block as DuplicatableBlock)) {
          return true;
        }
        return false;
      case "docs":
      case "mcpServers":
      case "models":
      case "prompts":
      default:
        if (
          this.isCommonBlockDuplicated(block as DuplicatableBlock, blockType)
        ) {
          return true;
        }
        return false;
    }
  }
}
