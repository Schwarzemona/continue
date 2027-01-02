// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import * as os from "os";
import * as path from "path";

import type { ConfigValidationError } from "@continuedev/config-yaml";
import { parseMarkdownRule } from "@continuedev/config-yaml";
import z from "zod";
import type { IDE, Skill } from "../..";
import { walkDir } from "../../indexing/walkDir";
import { getErrorMessage } from "../../util/errors";
import { compareNormalizedNames } from "../../util/nameOrder";
import { localPathToUri } from "../../util/pathToUri";
import { findUriInDirs, joinPathsToUri } from "../../util/uri";
import { getAllDotContinueDefinitionFiles } from "../loadLocalAssistants";

const skillFrontmatterSchema = z.object({
  name: z.string().min(1),
  description: z.string().min(1),
});

const SKILLS_DIR = "skills";
const CLAUDE_DIR = ".claude";
const SKILL_FILENAME = "SKILL.md";

interface SkillFile {
  path: string;
  content: string;
}

/**
 * FS 列挙順に依存しない並びへ正規化する。
 *
 * 同名スキルが並ぶ場合は登録経路順（ワークスペース `.continue/skills` →
 * グローバル `.continue/skills` → `.claude/skills`）の先頭 1 件だけ残す。
 * これは `readSkillImpl` が name の先頭 1 件を返す挙動と一致させるためで、
 * rules 側の `getAvailableRules` と同じ方針。
 * 同一ディレクトリ内の走査順は `walkDir` が名前の整列順へ正規化するため決定論的。
 */
export function canonicalizeSkills(skills: Skill[]): Skill[] {
  const seenNames = new Set<string>();
  const unique = skills.filter((skill) => {
    if (seenNames.has(skill.name)) {
      return false;
    }
    seenNames.add(skill.name);
    return true;
  });
  return unique.sort((a, b) => compareNormalizedNames(a.name, b.name));
}

/**
 * Directories scanned for Claude-style skills.
 *
 * The global entry is Claude's own `~/.claude/skills`, NOT `~/.continue/skills`:
 * the latter is already scanned by getAllDotContinueDefinitionFiles below, and
 * scanning it here as well registered every global skill twice.
 */
export async function getClaudeSkillsDirs(ide: IDE): Promise<string[]> {
  const fullDirs = (await ide.getWorkspaceDirs()).map((dir) =>
    joinPathsToUri(dir, CLAUDE_DIR, SKILLS_DIR),
  );

  fullDirs.push(
    localPathToUri(path.join(os.homedir(), CLAUDE_DIR, SKILLS_DIR)),
  );

  return fullDirs;
}

/**
 * Get skills from .claude/skills directories.
 *
 * Contents are read here so that loadMarkdownSkills never reads the same
 * SKILL.md a second time.
 */
async function getClaudeSkillFiles(ide: IDE): Promise<SkillFile[]> {
  const fullDirs = await getClaudeSkillsDirs(ide);

  const files = await Promise.all(
    fullDirs.map(async (dir) => {
      const exists = await ide.fileExists(dir);
      if (!exists) return [];
      const uris = (
        await walkDir(dir, ide, { source: "get .claude skills files" })
      ).filter((uri) => uri.endsWith(SKILL_FILENAME));
      return Promise.all(
        uris.map(async (uri) => ({
          path: uri,
          content: await ide.readFile(uri),
        })),
      );
    }),
  );

  return files.flat();
}

export async function loadMarkdownSkills(ide: IDE) {
  const errors: ConfigValidationError[] = [];
  const skills: Skill[] = [];

  try {
    // Both sources already carry contents, so a SKILL.md found while scanning
    // a directory is never read a second time here.
    const skillFiles = [
      ...(await getAllDotContinueDefinitionFiles(
        ide,
        {
          includeGlobal: true,
          includeWorkspace: true,
          fileExtType: "markdown",
        },
        SKILLS_DIR,
      )),
      ...(await getClaudeSkillFiles(ide)),
    ].filter((file) => file.path.endsWith(SKILL_FILENAME));

    const workspaceDirs = await ide.getWorkspaceDirs();
    for (const { path: fileUri, content } of skillFiles) {
      try {
        const { frontmatter, markdown } = parseMarkdownRule(
          content,
        ) as unknown as { frontmatter: Skill; markdown: string };

        const validatedFrontmatter = skillFrontmatterSchema.parse(frontmatter);

        const filesInSkillsDirectory = (
          await walkDir(fileUri.substring(0, fileUri.lastIndexOf("/")), ide, {
            source: "get skill files",
          })
        )
          // do not include SKILL.md as it is already in content
          .filter((file) => !file.endsWith(SKILL_FILENAME));

        const foundRelativeUri = findUriInDirs(fileUri, workspaceDirs);

        skills.push({
          ...validatedFrontmatter,
          content: markdown,
          path:
            foundRelativeUri.foundInDir !== null &&
            foundRelativeUri.foundInDir !== ""
              ? foundRelativeUri.relativePathOrBasename
              : fileUri,
          files: filesInSkillsDirectory,
        });
      } catch (error) {
        errors.push({
          fatal: false,
          message: `Failed to parse markdown skill file: ${getErrorMessage(error)}`,
        });
      }
    }
  } catch (err) {
    errors.push({
      fatal: false,
      message: `Error loading markdown skill files: ${getErrorMessage(err)}`,
    });
  }

  return { skills: canonicalizeSkills(skills), errors };
}
