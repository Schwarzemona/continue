// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import * as YAML from "yaml";
import z from "zod";
import type { PackageIdentifier } from "../browser.js";
import { packageIdentifierToDisplayName } from "../browser.js";
import type { RuleObject } from "../schemas/index.js";

export interface RuleFrontmatter {
  globs?: RuleObject["globs"];
  regex?: RuleObject["regex"];
  name?: RuleObject["name"];
  description?: RuleObject["description"];
  alwaysApply?: RuleObject["alwaysApply"];
  invokable?: RuleObject["invokable"];
}

// rule frontmatter の既知フィールドの型。agent file 側（agentFiles.ts）が
// 同じパーサを使うため、未知フィールドは落とさず保持し、既知フィールド
// だけを検証する。型違いのフィールドは落として警告し、下流へ流さない
// name は含めない。rule 側は getRuleName が型違いをフォールバックし、
// agent file 側は zod 検証で「無効なフロントマター」として弾くため、
// ここで落とすと agent file のエラーメッセージが変わってしまう
const ruleFrontmatterFieldSchemas = {
  globs: z.union([z.string(), z.array(z.string())]),
  regex: z.union([z.string(), z.array(z.string())]),
  description: z.string(),
  alwaysApply: z.boolean(),
  invokable: z.boolean(),
} as const;

function validateRuleFrontmatter(
  parsed: Record<string, unknown>,
): RuleFrontmatter {
  const frontmatter: Record<string, unknown> = { ...parsed };
  for (const [field, schema] of Object.entries(ruleFrontmatterFieldSchemas)) {
    const value: unknown = frontmatter[field];
    // 未指定・null（YAMLで `globs:` とだけ書いた場合等）は従来どおり
    // 未指定として扱い、警告しない
    if (value === undefined || value === null) {
      delete frontmatter[field];
      continue;
    }
    const result = schema.safeParse(value);
    if (!result.success) {
      console.warn(
        `frontmatter の ${field} の型が不正なため無視します: ${result.error.issues
          .map((issue) => issue.message)
          .join(", ")}`,
      );
      delete frontmatter[field];
    }
  }
  return frontmatter;
}

/**
 * Parses markdown content with YAML frontmatter
 */
export function parseMarkdownRule(content: string): {
  frontmatter: RuleFrontmatter;
  markdown: string;
} {
  // Normalize line endings to \n and strip a leading BOM (otherwise the first
  // `---` is not recognized and frontmatter parsing fails)
  const normalizedContent = content
    .replace(/\r\n/g, "\n")
    .replace(/^\uFEFF/, "");

  // More reliable frontmatter detection
  const parts = normalizedContent.split(/^---\s*$/m);

  // If we have at least 3 parts (before ---, frontmatter, after ---), we have frontmatter
  if (parts.length >= 3) {
    const frontmatterStr = parts[1];
    // Join the remaining parts back together (in case there are more --- in the markdown)
    const markdownContent = parts.slice(2).join("---");

    try {
      // Parse YAML frontmatter
      const parsed: unknown = YAML.parse(frontmatterStr);
      // 空・スカラー等の frontmatter は空として扱う。オブジェクトの
      // 場合は既知フィールドの型を検証し、型違いは落とす
      const frontmatter: RuleFrontmatter =
        typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
          ? validateRuleFrontmatter(parsed as Record<string, unknown>)
          : {};
      return { frontmatter, markdown: markdownContent.trim() };
    } catch (e) {
      // Error parsing frontmatter, treat as markdown only
      console.warn("Error parsing markdown frontmatter:", e);
      return { frontmatter: {}, markdown: normalizedContent };
    }
  }

  // No frontmatter found
  return { frontmatter: {}, markdown: normalizedContent };
}

export function getRuleName(
  frontmatter: RuleFrontmatter,
  id: PackageIdentifier,
): string {
  // YAML 由来のため name は型に反して null 等になりうる。その場合は従来どおり
  // ファイル名由来へフォールバックする
  if (typeof frontmatter.name === "string" && frontmatter.name !== "") {
    return frontmatter.name;
  }

  const displayName = packageIdentifierToDisplayName(id);

  // If it's a file identifier, extract the last two parts of the file path
  if (id.uriType === "file") {
    // Handle both forward slashes and backslashes, get the last two segments
    const segments = displayName.split(/[/\\]/);
    const lastTwoParts = segments.slice(-2);
    return lastTwoParts.filter(Boolean).join("/");
  }

  // Otherwise return the display name as-is (for slug identifiers)
  return displayName;
}

function getGlobPattern(globs: RuleFrontmatter["globs"], relativeDir?: string) {
  if (relativeDir === undefined) {
    return globs;
  }
  if (relativeDir.includes(".continue")) {
    return globs;
  }
  if (!relativeDir.endsWith("/")) {
    relativeDir = relativeDir.concat("/");
  }
  const prependDirAndApplyGlobstar = (glob: string) => {
    if (glob.startsWith("**")) {
      return relativeDir.concat(glob);
    }
    return relativeDir.concat("**/", glob);
  };
  // YAML で `globs:` とだけ書くと null になるため、従来どおり未指定として扱う
  const rawGlobs: unknown = globs;
  if (rawGlobs === undefined || rawGlobs === null || rawGlobs === "") {
    return relativeDir.concat("**/*");
  }
  if (Array.isArray(globs)) {
    return globs.map(prependDirAndApplyGlobstar);
  }
  if (typeof globs === "string") {
    return prependDirAndApplyGlobstar(globs);
  }
  return relativeDir.concat("**/*");
}

export function markdownToRule(
  rule: string,
  id: PackageIdentifier,
  relativePathForGlobs?: string,
): RuleObject {
  const { frontmatter, markdown } = parseMarkdownRule(rule);

  return {
    name: getRuleName(frontmatter, id),
    rule: markdown,
    globs: getGlobPattern(frontmatter.globs, relativePathForGlobs),
    regex: frontmatter.regex,
    description: frontmatter.description,
    alwaysApply: frontmatter.alwaysApply,
    invokable: frontmatter.invokable,
    sourceFile: id.uriType === "file" ? id.fileUri : undefined,
  };
}
