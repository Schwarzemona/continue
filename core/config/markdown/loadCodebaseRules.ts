// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ConfigValidationError } from "@continuedev/config-yaml";
import { markdownToRule } from "@continuedev/config-yaml";
import type { IDE, RuleWithSource } from "../..";
import { walkDirs } from "../../indexing/walkDir";
import { RULES_MARKDOWN_FILENAME } from "../../llm/rules/constants";
import { getErrorMessage } from "../../util/errors";
import { findUriInDirs, getUriPathBasename } from "../../util/uri";

export class CodebaseRulesCache {
  private static instance: CodebaseRulesCache | null = null;
  private constructor() {
    // シングルトン: getInstance 経由でのみ構築するため、構築時の処理は持たない
  }

  public static getInstance(): CodebaseRulesCache {
    CodebaseRulesCache.instance ??= new CodebaseRulesCache();
    return CodebaseRulesCache.instance;
  }
  rules: RuleWithSource[] = [];
  errors: ConfigValidationError[] = [];
  /** 進行中の refresh。未完了の間に config load が空の一覧で確定するのを防ぐために待機できる。 */
  private pendingRefresh: Promise<void> | null = null;

  async refresh(ide: IDE) {
    const pending = loadCodebaseRules(ide).then(({ rules, errors }) => {
      this.rules = rules;
      this.errors = errors;
    });
    this.pendingRefresh = pending;
    try {
      await pending;
    } finally {
      if (this.pendingRefresh === pending) {
        this.pendingRefresh = null;
      }
    }
  }

  /**
   * 進行中の refresh があれば待機する。
   *
   * 起動直後の初回 config load が空の colocated rules で tools 説明欄を確定させると、
   * refresh 後の再 load で tools 配列が変わりプロンプトキャッシュの接頭辞が失効する。
   * `loadRules` 側で待機することで、その 1 回だけのズレをなくす。
   */
  async waitForPendingRefresh(): Promise<void> {
    await this.pendingRefresh;
  }
  async update(ide: IDE, uri: string) {
    const content = await ide.readFile(uri);
    const workspaceDirs = await ide.getWorkspaceDirs();
    const { relativePathOrBasename, foundInDir } = findUriInDirs(
      uri,
      workspaceDirs,
    );
    if (foundInDir === null || foundInDir === "") {
      console.warn(
        `Failed to load codebase rule ${uri}: URI not found in workspace`,
      );
    }
    const rule = markdownToRule(
      content,
      {
        uriType: "file",
        fileUri: uri,
      },
      relativePathOrBasename,
    );
    const ruleWithSource: RuleWithSource = {
      ...rule,
      source: "colocated-markdown",
      sourceFile: uri,
    };
    const matchIdx = this.rules.findIndex((r) => r.sourceFile === uri);
    if (matchIdx === -1) {
      this.rules.push(ruleWithSource);
    } else {
      this.rules[matchIdx] = ruleWithSource;
    }
  }
  remove(uri: string) {
    this.rules = this.rules.filter((r) => r.sourceFile !== uri);
  }
}

/**
 * Loads rules from rules.md files colocated in the codebase
 */
export async function loadCodebaseRules(ide: IDE): Promise<{
  rules: RuleWithSource[];
  errors: ConfigValidationError[];
}> {
  const errors: ConfigValidationError[] = [];
  const rules: RuleWithSource[] = [];

  try {
    // Get all files from the workspace
    const allFiles = await walkDirs(ide);

    // Filter to just rules.md files
    const rulesMdFiles = allFiles.filter((file) => {
      const filename = getUriPathBasename(file);
      return filename === RULES_MARKDOWN_FILENAME;
    });

    // Process each rules.md file
    for (const filePath of rulesMdFiles) {
      try {
        const content = await ide.readFile(filePath);
        const { relativePathOrBasename, foundInDir, uri } = findUriInDirs(
          filePath,
          await ide.getWorkspaceDirs(),
        );
        if (foundInDir !== null && foundInDir !== "") {
          const lastSlashIndex = relativePathOrBasename.lastIndexOf("/");
          const parentDir = relativePathOrBasename.substring(0, lastSlashIndex);
          const rule = markdownToRule(
            content,
            {
              uriType: "file",
              fileUri: uri,
            },
            parentDir,
          );

          rules.push({
            ...rule,
            source: "colocated-markdown",
            sourceFile: filePath,
          });
        } else {
          console.warn(
            `Failed to load codebase rule ${uri}: URI not found in workspace dirs`,
          );
        }
      } catch (e) {
        errors.push({
          fatal: false,
          message: `Failed to parse colocated rule file ${filePath}: ${getErrorMessage(e)}`,
        });
      }
    }
  } catch (e) {
    errors.push({
      fatal: false,
      message: `Error loading colocated rule files: ${getErrorMessage(e)}`,
    });
  }

  return { rules, errors };
}
