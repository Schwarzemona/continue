// File name: nameOrder.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import { compareNormalizedNames } from "./nameOrder";

it("compareNormalizedNames sorts names ascending", () => {
  const names = [
    "typescript-testing",
    "colors",
    "docs-style",
    "bigger-picture",
  ];
  const sorted = [...names].sort(compareNormalizedNames);
  expect(sorted).toEqual([
    "bigger-picture",
    "colors",
    "docs-style",
    "typescript-testing",
  ]);
});

it("compareNormalizedNames ignores case on the primary key", () => {
  // 素朴な codepoint 比較だと "Beta"(0x42) は "alpha"(0x61) より先になるが、
  // 大文字小文字を無視した整列順では alpha が先
  expect(compareNormalizedNames("Beta", "alpha")).toBeGreaterThan(0);
  expect(compareNormalizedNames("alpha", "Beta")).toBeLessThan(0);
});

it("compareNormalizedNames breaks same-spelling ties by codepoint", () => {
  expect(compareNormalizedNames("Alpha", "alpha")).toBeLessThan(0);
  expect(compareNormalizedNames("alpha", "Alpha")).toBeGreaterThan(0);
});

it("compareNormalizedNames returns 0 for identical names", () => {
  expect(compareNormalizedNames("docs-style", "docs-style")).toBe(0);
});

it("compareNormalizedNames orders punctuation by codepoint, not locale", () => {
  const names = ["aa", "a_b", "a-b"];
  expect([...names].sort(compareNormalizedNames)).toEqual(["a-b", "a_b", "aa"]);
});

it("compareNormalizedNames gives the same order regardless of input permutation", () => {
  const base = ["src/b.ts", "src/A.ts", "src/a.ts", "src/B.ts"];
  const forward = [...base].sort(compareNormalizedNames);
  const reversed = [...base].reverse().sort(compareNormalizedNames);
  const shuffled = [base[2], base[0], base[3], base[1]].sort(
    compareNormalizedNames,
  );
  expect(reversed).toEqual(forward);
  expect(shuffled).toEqual(forward);
});
