// File name: loadMarkdownSkills.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Skill } from "../..";
import { walkDirCache } from "../../indexing/walkDir";
import { testIde } from "../../test/fixtures";
import {
  addToTestDir,
  setUpTestDir,
  tearDownTestDir,
  TEST_DIR,
} from "../../test/testDir";
import FileSystemIde from "../../util/filesystem";
import { localPathToUri } from "../../util/pathToUri";
import { getGlobalFolderWithName } from "../../util/paths";
import {
  canonicalizeSkills,
  getClaudeSkillsDirs,
  loadMarkdownSkills,
} from "./loadMarkdownSkills";

function skillFile(name: string): string {
  return `---\nname: ${name}\ndescription: ${name} description\n---\n${name} body`;
}

// core/test/vitest.global-setup.ts points CONTINUE_GLOBAL_DIR at an isolated
// directory, so the "global" skills folder can be exercised safely here.
const hasIsolatedGlobalDir = Boolean(process.env.CONTINUE_GLOBAL_DIR);
const globalSkillsDir = getGlobalFolderWithName("skills");

class CountingFileSystemIde extends FileSystemIde {
  public skillFileReads = 0;

  readFile(fileUri: string): Promise<string> {
    if (fileUri.endsWith("SKILL.md")) {
      this.skillFileReads += 1;
    }
    return super.readFile(fileUri);
  }
}

describe("loadMarkdownSkills", () => {
  beforeEach(() => {
    setUpTestDir();
    if (hasIsolatedGlobalDir) {
      fs.mkdirSync(globalSkillsDir, { recursive: true });
    }
    walkDirCache.invalidate();

    addToTestDir([
      [".continue/skills/continue-skill/SKILL.md", skillFile("continue-skill")],
      [".claude/skills/claude-skill/SKILL.md", skillFile("claude-skill")],
      [".continue/skills/not-a-skill.md", "frontmatter-less markdown"],
      [".claude/skills/not-a-skill.md", "frontmatter-less markdown"],
    ]);
  });

  afterEach(() => {
    tearDownTestDir();
    if (hasIsolatedGlobalDir) {
      fs.rmSync(globalSkillsDir, { recursive: true, force: true });
    }
    walkDirCache.invalidate();
  });

  it("loads skills from both .continue/skills and .claude/skills", async () => {
    const { skills, errors } = await loadMarkdownSkills(testIde);

    expect(errors).toHaveLength(0);
    const names = skills.map((skill) => skill.name);
    expect(names).toContain("continue-skill");
    expect(names).toContain("claude-skill");
  });

  it("does not register the same skill twice", async () => {
    const { skills } = await loadMarkdownSkills(testIde);

    const names = skills.map((skill) => skill.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it("loadMarkdownSkills lists skills in ascending name order", async () => {
    addToTestDir([
      [".continue/skills/zebra-skill/SKILL.md", skillFile("zebra-skill")],
      [".continue/skills/alpha-skill/SKILL.md", skillFile("alpha-skill")],
    ]);
    walkDirCache.invalidate();

    const { skills } = await loadMarkdownSkills(testIde);
    const names = skills.map((skill) => skill.name);

    expect(names).toEqual([...names].sort());
    expect(names[0]).toBe("alpha-skill");
    expect(names).toContain("zebra-skill");
  });

  it("loadMarkdownSkills keeps the .continue registration when a name is duplicated in .claude", async () => {
    addToTestDir([
      [
        ".continue/skills/dup-skill/SKILL.md",
        "---\nname: dup-skill\ndescription: from continue\n---\ncontinue body",
      ],
      [
        ".claude/skills/dup-skill/SKILL.md",
        "---\nname: dup-skill\ndescription: from claude\n---\nclaude body",
      ],
    ]);
    walkDirCache.invalidate();

    const { skills } = await loadMarkdownSkills(testIde);
    const dupSkills = skills.filter((skill) => skill.name === "dup-skill");

    expect(dupSkills).toHaveLength(1);
    expect(dupSkills[0].description).toBe("from continue");
    expect(dupSkills[0].content).toContain("continue body");
  });

  it("canonicalizeSkills dedupes by name and sorts ascending regardless of input order", () => {
    const skills = [
      {
        name: "zeta",
        description: "z",
        path: "zeta/SKILL.md",
        content: "z",
        files: [],
      },
      {
        name: "dup-name",
        description: "first registration",
        path: "first/SKILL.md",
        content: "first",
        files: [],
      },
      {
        name: "dup-name",
        description: "duplicate registration",
        path: "duplicate/SKILL.md",
        content: "duplicate",
        files: [],
      },
      {
        name: "Alpha",
        description: "a",
        path: "Alpha/SKILL.md",
        content: "a",
        files: [],
      },
    ] satisfies Skill[];

    const result = canonicalizeSkills(skills);

    // 同名は登録順の先頭 1 件だけ残し（readSkillImpl の find と同じ規則）、
    // 一覧は大文字小文字を無視した名前の整列順で固定する
    expect(result.map((skill) => skill.name)).toEqual([
      "Alpha",
      "dup-name",
      "zeta",
    ]);
    expect(result.find((skill) => skill.name === "dup-name")?.description).toBe(
      "first registration",
    );
  });

  it("ignores markdown files that are not named SKILL.md", async () => {
    const { skills } = await loadMarkdownSkills(testIde);

    const basenames = skills.map((skill) => skill.path.split("/").pop());
    expect(basenames).not.toContain("not-a-skill.md");
  });

  it("reads each skill file exactly once", async () => {
    const countingIde = new CountingFileSystemIde(TEST_DIR);

    const { skills } = await loadMarkdownSkills(countingIde);

    expect(skills.length).toBeGreaterThan(0);
    expect(countingIde.skillFileReads).toBe(skills.length);
  });

  it("keeps the skill body from the file that was read", async () => {
    const { skills } = await loadMarkdownSkills(testIde);

    const skill = skills.find((entry) => entry.name === "continue-skill");
    expect(skill?.content).toContain("continue-skill body");
  });

  it("uses ~/.claude/skills as the global skills directory", async () => {
    const dirs = await getClaudeSkillsDirs(testIde);

    expect(dirs).toContain(
      localPathToUri(path.join(os.homedir(), ".claude", "skills")),
    );
  });

  it("does not rescan ~/.continue/skills, which is loaded separately", async () => {
    const dirs = await getClaudeSkillsDirs(testIde);

    expect(dirs).not.toContain(
      localPathToUri(getGlobalFolderWithName("skills")),
    );
  });

  it.skipIf(!hasIsolatedGlobalDir)(
    "registers a skill from the global skills directory exactly once",
    async () => {
      const globalSkillPath = path.join(
        globalSkillsDir,
        "global-skill",
        "SKILL.md",
      );
      fs.mkdirSync(path.dirname(globalSkillPath), { recursive: true });
      fs.writeFileSync(globalSkillPath, skillFile("global-skill"));
      walkDirCache.invalidate();

      const { skills, errors } = await loadMarkdownSkills(testIde);

      expect(errors).toHaveLength(0);
      expect(
        skills.filter((skill) => skill.name === "global-skill"),
      ).toHaveLength(1);
    },
  );
});
