// File name: git.integration.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import { execSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "vitest";
import type { ToolExtras } from "../..";
import FileSystemIde from "../../util/filesystem";
import { localPathToUri } from "../../util/pathToUri";
import { gitCommitImpl } from "./gitCommit";
import { gitLogImpl } from "./gitLog";
import { gitPushImpl } from "./gitPush";
import { gitShowImpl } from "./gitShow";
import { gitStatusImpl } from "./gitStatus";

function git(cwd: string, args: string): string {
  return execSync(`git ${args}`, {
    cwd,
    encoding: "utf8",
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
  });
}

/** 日本語名を含む実在のgitリポジトリを一時ディレクトリに作成する */
function createRepo(): string {
  const repoDir = fs.mkdtempSync(path.join(os.tmpdir(), "continue-git-"));
  git(repoDir, "init -q -b main");
  // tool側のコマンドには -c を injecting できないため、リポジトリローカルに設定する
  git(repoDir, "config user.name continue-test");
  git(repoDir, "config user.email continue-test@example.com");
  fs.writeFileSync(path.join(repoDir, "a.ts"), "export const a = 1;\n");
  fs.writeFileSync(
    path.join(repoDir, "日本語.md"),
    "# 変更前\ncommitされた内容\n",
  );
  git(repoDir, "add -A");
  git(repoDir, `commit -q -m "feat: 初期コミット"`);
  return repoDir;
}

function makeExtras(repoDir: string): ToolExtras {
  return {
    // IDEプロトコルではgetWorkspaceDirsはURIを返すため、URIで構築する
    ide: new FileSystemIde(localPathToUri(repoDir)),
    config: { selectedModelByRole: { chat: null } },
  } as unknown as ToolExtras;
}

test("git tools read a real repository without garbled japanese output", async () => {
  const repoDir = createRepo();
  try {
    fs.writeFileSync(path.join(repoDir, "a.ts"), "export const a = 2;\n");
    fs.writeFileSync(path.join(repoDir, "追跡外.md"), "# 未追跡\n");

    const [status] = await gitStatusImpl({}, makeExtras(repoDir));

    expect(status.content).toContain("## main");
    expect(status.content).toContain(" M a.ts");
    expect(status.content).toContain("?? 追跡外.md");
    expect(status.content).not.toContain("\\346\\227\\245");

    const [headFile] = await gitShowImpl(
      { filepath: path.join(repoDir, "日本語.md") },
      makeExtras(repoDir),
    );
    expect(headFile.content).toContain("commitされた内容");
    expect(headFile.name).toContain("日本語.md");
  } finally {
    fs.rmSync(repoDir, { recursive: true, force: true });
  }
});

test("git tools write a real repository with a scoped commit", async () => {
  const repoDir = createRepo();
  try {
    fs.writeFileSync(path.join(repoDir, "a.ts"), "export const a = 2;\n");
    fs.writeFileSync(path.join(repoDir, "b.ts"), "export const b = 1;\n");

    const extras = makeExtras(repoDir);
    const message = [
      "feat: 変更をコミット",
      "",
      '- 本文の一行目 "quoted" & | %',
      "- $(echo x) `id`",
    ].join("\n");
    const results = await gitCommitImpl({ message, paths: ["a.ts"] }, extras);

    expect(results[0].content).toContain("changed files:");
    expect(results[0].content).toContain("a.ts");
    expect(git(repoDir, "status --porcelain")).toContain("?? b.ts");
    expect(git(repoDir, "log -1 --pretty=format:%B").trim()).toBe(message);
    expect(
      fs.existsSync(path.join(repoDir, ".git", "CONTINUE_COMMIT_MSG")),
    ).toBe(false);

    const [log] = await gitLogImpl({ limit: 1 }, extras);
    expect(log.content).toContain("feat: 変更をコミット");

    const [status] = await gitStatusImpl({}, extras);
    expect(status.content).not.toContain(" M a.ts");
  } finally {
    fs.rmSync(repoDir, { recursive: true, force: true });
  }
});

test("git tools push committed work to a local remote", async () => {
  const repoDir = createRepo();
  const remoteDir = fs.mkdtempSync(
    path.join(os.tmpdir(), "continue-git-remote-"),
  );
  try {
    git(remoteDir, "init -q --bare");
    git(repoDir, `remote add origin "${remoteDir}"`);

    const result = await gitPushImpl(
      { remote: "origin", setUpstream: true },
      makeExtras(repoDir),
    );

    expect(result[0].content).toMatch(/main/);
    expect(git(repoDir, "ls-remote --heads origin")).toContain(
      "refs/heads/main",
    );
  } finally {
    fs.rmSync(remoteDir, { recursive: true, force: true });
    fs.rmSync(repoDir, { recursive: true, force: true });
  }
});
