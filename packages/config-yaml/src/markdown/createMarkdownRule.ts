// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import * as YAML from "yaml";
import type { RuleFrontmatter } from "./markdownToRule.js";

export const RULE_FILE_EXTENSION = "md";

/**
 * Sanitizes a rule name for use in filenames (removes special chars, replaces spaces with dashes)
 *
 * 文字・数字を ASCII に限定しない。ASCII 限定だと日本語などのルール名が
 * 全て除去され、空ファイル名 (".md") が生成されてしまう。
 */
export function sanitizeRuleName(name: string): string {
  return (
    name
      .toLowerCase()
      // 文字(\p{L})・数字(\p{N})・空白・ハイフンのみ残す（パス区切りや制御文字は除去）
      .replace(/[^\p{L}\p{N}\s-]/gu, "")
      .replace(/\s+/g, "-")
      .replace(/^-+|-+$/g, "")
  );
}

/**
 * Creates markdown content with YAML frontmatter in the format expected by parseMarkdownRule
 */
export function createMarkdownWithFrontmatter(
  frontmatter: RuleFrontmatter,
  markdown: string,
): string {
  const frontmatterStr = YAML.stringify(frontmatter).trim();
  return `---\n${frontmatterStr}\n---\n\n${markdown}`;
}

/**
 * Creates a rule markdown file content from rule components
 */
export function createRuleMarkdown(
  name: string,
  ruleContent: string,
  options: {
    description?: string;
    globs?: string | string[];
    regex?: string | string[];
    alwaysApply?: boolean;
    invokable?: boolean;
  } = {},
): string {
  // name は frontmatter に必ず残す。欠落すると読み込み側 (getRuleName) が
  // ファイル名由来の "rules/<basename>" へフォールバックし、作成時に渡した
  // ルール名が request_rule で引けなくなる。
  const frontmatter: RuleFrontmatter = {};
  const trimmedName = name.trim();
  if (trimmedName) {
    frontmatter.name = trimmedName;
  }

  if (options.globs !== undefined && options.globs !== "") {
    frontmatter.globs =
      typeof options.globs === "string" ? options.globs.trim() : options.globs;
  }

  if (options.regex !== undefined && options.regex !== "") {
    frontmatter.regex =
      typeof options.regex === "string" ? options.regex.trim() : options.regex;
  }

  if (options.description !== undefined && options.description !== "") {
    frontmatter.description = options.description.trim();
  }

  if (options.invokable !== undefined) {
    frontmatter.invokable = options.invokable;
  }

  if (options.alwaysApply !== undefined) {
    frontmatter.alwaysApply = options.alwaysApply;
  }

  return createMarkdownWithFrontmatter(frontmatter, ruleContent);
}
