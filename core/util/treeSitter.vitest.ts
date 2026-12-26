// File name: treeSitter.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import { describe, expect, it } from "vitest";
import { getSymbolsForFile } from "./treeSitter";

describe("getSymbolsForFile", () => {
  it("extracts classes and methods from JavaScript", async () => {
    const content = [
      "class Calculator {",
      "  add(number) {",
      "    return number;",
      "  }",
      "}",
    ].join("\n");
    const symbols = await getSymbolsForFile("file:///mock/test.js", content);
    const names = (symbols ?? []).map((s) => s.name);
    expect(names).toContain("Calculator");
    expect(names).toContain("add");
  });

  it("extracts top-level functions from JavaScript (function_declaration)", async () => {
    const content = [
      "function fooBar() {",
      "  return 1;",
      "}",
      "module.exports = { fooBar };",
    ].join("\n");
    const symbols = await getSymbolsForFile("file:///mock/fn.js", content);
    const names = (symbols ?? []).map((s) => s.name);
    expect(names).toContain("fooBar");
  });

  it("extracts exported functions and classes from TypeScript", async () => {
    const content = [
      "export function getContextItems(items: any[]): any[] {",
      "  return items;",
      "}",
      "",
      "export class FooBar {}",
    ].join("\n");
    const symbols = await getSymbolsForFile("file:///mock/a.ts", content);
    const names = (symbols ?? []).map((s) => s.name);
    expect(names).toContain("getContextItems");
    expect(names).toContain("FooBar");
  });
});
