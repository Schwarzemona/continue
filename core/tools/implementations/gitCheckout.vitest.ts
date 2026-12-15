// File name: gitCheckout.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import { expect, test } from "vitest";
import { gitCheckoutImpl } from "./gitCheckout";
import { gitCommands, makeGitExtras } from "./gitTestMocks";

function makeCheckoutExtras(status: string) {
  return makeGitExtras((command) => {
    if (command.includes("status --porcelain")) {
      return [status, ""];
    }
    return ["", ""];
  });
}

test("gitCheckoutImpl refuses a branch switch with tracked changes", async () => {
  const { extras, calls } = makeCheckoutExtras(" M src/a.ts");

  await expect(gitCheckoutImpl({ ref: "main" }, extras)).rejects.toThrow(
    "未コミットの変更があるためブランチを切り替えられません",
  );
  expect(
    gitCommands(calls).some((command) => command.includes("checkout")),
  ).toBe(false);
});

test("gitCheckoutImpl allows a switch when only untracked files exist", async () => {
  const { extras, calls } = makeCheckoutExtras("?? draft.md");

  await gitCheckoutImpl({ ref: "main" }, extras);

  expect(
    gitCommands(calls).some((command) => command.includes("checkout main")),
  ).toBe(true);
});

test("gitCheckoutImpl creates a new branch with -b", async () => {
  const { extras, calls } = makeCheckoutExtras(" M src/a.ts");

  const result = await gitCheckoutImpl(
    { ref: "feature/x", create: true },
    extras,
  );

  expect(
    gitCommands(calls).some((command) =>
      command.includes("checkout -b feature/x"),
    ),
  ).toBe(true);
  expect(result[0].description).toContain(
    "ブランチ feature/x を作成して切り替え",
  );
});

test("gitCheckoutImpl refuses to switch during a conflict", async () => {
  const { extras } = makeCheckoutExtras("UU src/a.ts");

  await expect(gitCheckoutImpl({ ref: "main" }, extras)).rejects.toThrow(
    "コンフリクト中のファイルがあります",
  );
});

test("gitCheckoutImpl rejects an unsafe ref", async () => {
  const { extras } = makeCheckoutExtras("");

  await expect(
    gitCheckoutImpl({ ref: "main; git checkout -- ." }, extras),
  ).rejects.toThrow("不正なref指定です");
});
