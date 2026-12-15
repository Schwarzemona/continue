// File name: git.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import { expect, test } from "vitest";
import {
  assertValidRef,
  buildGitCommand,
  hasUnmerged,
  normalizeCommitMessage,
  parsePorcelainStatus,
  quoteGitArg,
  toGitError,
  toRepoRelativePath,
  trackedChanges,
  truncateGitOutput,
} from "./git";

test("quoteGitArg leaves safe tokens unquoted on both platforms", () => {
  expect(quoteGitArg("src/a.ts", false)).toBe("src/a.ts");
  expect(quoteGitArg("core.quotepath=false", false)).toBe(
    "core.quotepath=false",
  );
  expect(quoteGitArg("HEAD", true)).toBe("HEAD");
});

test("quoteGitArg escapes shell metacharacters as a literal on posix", () => {
  expect(quoteGitArg("a b.txt", false)).toBe(`'a b.txt'`);
  expect(quoteGitArg("it's", false)).toBe(`'it'\\''s'`);
  expect(quoteGitArg("$(whoami); echo x", false)).toBe(`'$(whoami); echo x'`);
  expect(quoteGitArg("`id`", false)).toBe("'`id`'");
});

test("quoteGitArg wraps metacharacters in double quotes on windows", () => {
  expect(quoteGitArg("a b.txt", true)).toBe(`"a b.txt"`);
  expect(quoteGitArg('say "hi"', true)).toBe(`"say \\"hi\\""`);
});

test("quoteGitArg rejects newlines", () => {
  expect(() => quoteGitArg("a\nb", false)).toThrow(
    "gitの引数に改行は使用できません",
  );
});

test("normalizeCommitMessage keeps newlines and normalizes line endings", () => {
  expect(
    normalizeCommitMessage("subject\r\n\r\n- bullet one\r\n- bullet two\r\n"),
  ).toBe("subject\n\n- bullet one\n- bullet two\n");
});

test("normalizeCommitMessage rejects empty messages and control characters", () => {
  expect(() => normalizeCommitMessage("  \n \n")).toThrow(
    "コミットメッセージが空です",
  );
  expect(() => normalizeCommitMessage("feat: a\x00b")).toThrow(
    "コミットメッセージに改行以外の制御文字は使用できません",
  );
});

test("buildGitCommand disables pager, octal escaping and terminal prompts", () => {
  const posix = buildGitCommand(["status", "--porcelain=v1"], false);
  expect(posix).toBe(
    "GIT_TERMINAL_PROMPT=0 git --no-pager -c core.quotepath=false status --porcelain=v1",
  );

  const win = buildGitCommand(["commit", "-m", "feat: add x"], true);
  expect(win).toBe(
    'set "GIT_TERMINAL_PROMPT=0" && git --no-pager -c core.quotepath=false commit -m "feat: add x"',
  );
});

test("assertValidRef accepts commit-ish refs and rejects anything shell-ish", () => {
  for (const ref of [
    "HEAD",
    "HEAD~1",
    "HEAD^",
    "main",
    "origin/main",
    "v1.2.3",
  ]) {
    expect(assertValidRef(ref)).toBe(ref);
  }
  for (const ref of [
    "HEAD; rm -rf /",
    "--hard",
    "a&&b",
    "a|b",
    "$(echo x)",
    "a b",
  ]) {
    expect(() => assertValidRef(ref)).toThrow("不正なref指定です");
  }
});

test("parsePorcelainStatus returns status codes and paths", () => {
  const entries = parsePorcelainStatus(
    [
      "## main...origin/main [ahead 1]",
      " M src/a.ts",
      "?? new.md",
      "R  old.ts -> new.ts",
      "",
    ].join("\n"),
  );

  // ブランチヘッダー行も1レコードとして含まれるが、状態判定には使わない
  expect(entries[1]).toEqual({ status: " M", path: "src/a.ts" });
  expect(entries[2]).toEqual({ status: "??", path: "new.md" });
  expect(entries[3].status).toBe("R ");
});

test("hasUnmerged detects conflict states", () => {
  expect(hasUnmerged(parsePorcelainStatus("UU a.ts"))).toBe(true);
  expect(hasUnmerged(parsePorcelainStatus("AA a.ts"))).toBe(true);
  expect(hasUnmerged(parsePorcelainStatus(" M a.ts"))).toBe(false);
});

test("trackedChanges excludes untracked files", () => {
  const entries = parsePorcelainStatus("?? a.md\n M b.ts\nM  c.ts");
  expect(trackedChanges(entries).map((entry) => entry.path)).toEqual([
    "b.ts",
    "c.ts",
  ]);
});

test("toRepoRelativePath normalizes separators and case on windows", () => {
  const isWin = process.platform === "win32";
  const root = isWin ? "D:/repo" : "/repo";
  const abs = isWin ? "D:\\REPO\\src\\a.ts" : "/repo/src/a.ts";
  expect(toRepoRelativePath(abs, root)).toBe("src/a.ts");
});

test("toRepoRelativePath keeps forward slashes for nested paths", () => {
  expect(toRepoRelativePath("/repo/a/b/c.md", "/repo")).toBe("a/b/c.md");
});

test("toRepoRelativePath rejects paths outside the repository", () => {
  expect(() => toRepoRelativePath("/elsewhere/a.ts", "/repo")).toThrow(
    "ファイルがリポジトリ内のディレクトリ配下にありません",
  );
});

test("toGitError maps known git failures to actionable hints", () => {
  const error = toGitError("fatal: not a git repository: /repo/.git");
  expect(error.message).toContain(
    "gitリポジトリが見つかりません。path にリポジトリ内のディレクトリを指定してください",
  );

  expect(
    toGitError(" ! [rejected] main -> main (non-fast-forward)").message,
  ).toContain("先にgit_pullしてください");
  expect(
    toGitError(new Error("nothing to commit, working tree clean")).message,
  ).toContain("コミット対象の変更がありません");
});

test("truncateGitOutput reports the omitted line count", () => {
  const output = Array.from({ length: 5 }, (_, i) => `l${i}`).join("\n");
  expect(truncateGitOutput(output, 5)).toBe(output);

  const truncated = truncateGitOutput(output, 2);
  expect(truncated).toBe("l0\nl1\n→ 3行を省略しました");
  expect(truncateGitOutput("   \n  ")).toBe("");
});
