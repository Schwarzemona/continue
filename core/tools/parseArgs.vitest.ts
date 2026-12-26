// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { describe, expect, it, test } from "vitest";
import type { ToolCallDelta } from "..";
import {
  coerceArgsToSchema,
  getBooleanArg,
  getNumberArg,
  getOptionalStringArg,
  getOptionalStringOrStringArrayArg,
  getStringArg,
  safeParseToolCallArgs,
} from "./parseArgs";

describe("safeParseToolCallArgs", () => {
  it("should parse valid JSON arguments", () => {
    const toolCall: ToolCallDelta = {
      id: "1",
      function: {
        name: "testFunction",
        arguments: '{"name": "test", "value": 123}',
      },
    };

    const result = safeParseToolCallArgs(toolCall);
    expect(result).toEqual({ name: "test", value: 123 });
  });

  it("should parse valid JSON arguments with whitespace", () => {
    const toolCall: ToolCallDelta = {
      id: "1",
      function: {
        name: "testFunction",
        arguments: '  {"name": "test", "value": 123}  ',
      },
    };

    const result = safeParseToolCallArgs(toolCall);
    expect(result).toEqual({ name: "test", value: 123 });
  });

  it("should return empty object for invalid JSON", () => {
    const toolCall: ToolCallDelta = {
      id: "1",
      function: {
        name: "testFunction",
        arguments: '{"name": "test", value: 123', // Invalid JSON
      },
    };

    const result = safeParseToolCallArgs(toolCall);
    expect(result).toEqual({});
  });

  it("should return empty object when arguments is empty", () => {
    const toolCall: ToolCallDelta = {
      id: "1",
      function: {
        name: "testFunction",
        arguments: "",
      },
    };

    const result = safeParseToolCallArgs(toolCall);
    expect(result).toEqual({});
  });

  it("should return empty object when arguments is null or undefined", () => {
    const toolCall1: ToolCallDelta = {
      id: "1",
      function: {
        name: "testFunction",
        arguments: null as any,
      },
    };

    const toolCall2: ToolCallDelta = {
      id: "1",
      function: {
        name: "testFunction",
        arguments: undefined,
      },
    };

    expect(safeParseToolCallArgs(toolCall1)).toEqual({});
    expect(safeParseToolCallArgs(toolCall2)).toEqual({});
  });

  it("should handle case when function is undefined", () => {
    const toolCall: ToolCallDelta = {
      id: "1",
      function: undefined,
    };

    const result = safeParseToolCallArgs(toolCall);
    expect(result).toEqual({});
  });
});

describe("getStringArg", () => {
  it("should return string argument when valid", () => {
    const args = { name: "test" };
    const result = getStringArg(args, "name");
    expect(result).toBe("test");
  });

  it("should throw error when argument is missing", () => {
    const args = { otherArg: "test" };
    expect(() => getStringArg(args, "name")).toThrowError(
      "引数「name」が必要です（空欄や空白のみは不可）。型: string",
    );
  });

  it("should throw error when argument is not a string", () => {
    const args = { name: 123 };
    expect(() => getStringArg(args, "name")).toThrowError(
      "引数「name」が必要です（空欄や空白のみは不可）。型: string",
    );
  });

  it("should throw error when argument is empty and empty not allowed", () => {
    const args = { name: "" };
    expect(() => getStringArg(args, "name")).toThrowError(
      "引数「name」は空欄や空白のみであってはなりません",
    );

    const argsWithSpace = { name: "   " };
    expect(() => getStringArg(argsWithSpace, "name")).toThrowError(
      "引数「name」は空欄や空白のみであってはなりません",
    );
  });

  it("should accept empty string when allowEmpty is true", () => {
    const args = { name: "" };
    const result = getStringArg(args, "name", true);
    expect(result).toBe("");

    const argsWithSpace = { name: "   " };
    const resultWithSpace = getStringArg(argsWithSpace, "name", true);
    expect(resultWithSpace).toBe("   ");
  });

  it("should handle null or undefined args", () => {
    expect(() => getStringArg(null, "name")).toThrowError(
      "引数「name」が必要です（空欄や空白のみは不可）。型: string",
    );
    expect(() => getStringArg(undefined, "name")).toThrowError(
      "引数「name」が必要です（空欄や空白のみは不可）。型: string",
    );
  });

  it("should convert parsed JSON object to string for contents parameter", () => {
    // This simulates the case where JSON.parse() has converted a JSON string into an object
    const args = { contents: { key: "value", number: 123 } };
    const result = getStringArg(args, "contents");
    expect(result).toBe('{"key":"value","number":123}');
  });

  it("should convert nested JSON object to string for contents parameter", () => {
    const args = {
      contents: {
        user: {
          name: "John",
          details: {
            age: 30,
            preferences: ["coding", "reading"],
          },
        },
      },
    };
    const result = getStringArg(args, "contents");
    const expected =
      '{"user":{"name":"John","details":{"age":30,"preferences":["coding","reading"]}}}';
    expect(result).toBe(expected);
  });

  it("should convert JSON array to string for contents parameter", () => {
    const args = { contents: ["item1", "item2", { key: "value" }] };
    const result = getStringArg(args, "contents");
    expect(result).toBe('["item1","item2",{"key":"value"}]');
  });

  it("should handle contents parameter that is already a string", () => {
    const args = { contents: "already a string" };
    const result = getStringArg(args, "contents");
    expect(result).toBe("already a string");
  });

  it("should handle contents parameter that is null", () => {
    const args = { contents: null };
    expect(() => getStringArg(args, "contents")).toThrowError(
      "引数「contents」が必要です（空欄や空白のみは不可）。型: string",
    );
  });
});

describe("getOptionalStringArg", () => {
  it("should return undefined when argument is not provided", () => {
    const args = { otherArg: "test" };
    const result = getOptionalStringArg(args, "name");
    expect(result).toBeUndefined();
  });

  it("should return string argument when valid", () => {
    const args = { name: "test" };
    const result = getOptionalStringArg(args, "name");
    expect(result).toBe("test");
  });

  it("should throw error when argument is not a string", () => {
    const args = { name: 123 };
    expect(() => getOptionalStringArg(args, "name")).toThrowError(
      "引数「name」が必要です（空欄や空白のみは不可）。型: string",
    );
  });

  it("should throw error when argument is empty and empty not allowed", () => {
    const args = { name: "" };
    expect(() => getOptionalStringArg(args, "name")).toThrowError(
      "引数「name」は空欄や空白のみであってはなりません",
    );
  });

  it("should accept empty string when allowEmpty is true", () => {
    const args = { name: "" };
    const result = getOptionalStringArg(args, "name", true);
    expect(result).toBe("");
  });

  it("should handle null or undefined args", () => {
    expect(getOptionalStringArg(null, "name")).toBeUndefined();
    expect(getOptionalStringArg(undefined, "name")).toBeUndefined();
  });
});

describe("getBooleanArg", () => {
  it("should return boolean argument when valid", () => {
    const argsTrue = { flag: true };
    const argsFalse = { flag: false };

    expect(getBooleanArg(argsTrue, "flag")).toBe(true);
    expect(getBooleanArg(argsFalse, "flag")).toBe(false);
  });

  it("should return undefined when argument is not provided and not required", () => {
    const args = { otherArg: true };
    const result = getBooleanArg(args, "flag");
    expect(result).toBeUndefined();
  });

  it("should throw error when argument is not provided and required", () => {
    const args = { otherArg: true };
    expect(() => getBooleanArg(args, "flag", true)).toThrowError(
      "引数「flag」が必要です（型: boolean）",
    );
  });

  it('should handle string "true" and "false" values', () => {
    const argsStringTrue = { flag: "true" };
    const argsStringFalse = { flag: "false" };
    const argsStringTrueUppercase = { flag: "TRUE" };
    const argsStringFalseUppercase = { flag: "FALSE" };

    expect(getBooleanArg(argsStringTrue, "flag")).toBe(true);
    expect(getBooleanArg(argsStringFalse, "flag")).toBe(false);
    expect(getBooleanArg(argsStringTrueUppercase, "flag")).toBe(true);
    expect(getBooleanArg(argsStringFalseUppercase, "flag")).toBe(false);
  });

  it("should throw error when argument is not a boolean or valid boolean string", () => {
    const argsNumber = { flag: 1 };
    const argsInvalidString = { flag: "yes" };
    const argsObject = { flag: {} };

    expect(() => getBooleanArg(argsNumber, "flag")).toThrowError(
      "引数「flag」はtrueまたはfalseのブール値でなければなりません",
    );
    expect(() => getBooleanArg(argsInvalidString, "flag")).toThrowError(
      "引数「flag」はtrueまたはfalseのブール値でなければなりません",
    );
    expect(() => getBooleanArg(argsObject, "flag")).toThrowError(
      "引数「flag」はtrueまたはfalseのブール値でなければなりません",
    );
  });

  it("should handle null or undefined args", () => {
    expect(getBooleanArg(null, "flag")).toBeUndefined();
    expect(getBooleanArg(undefined, "flag")).toBeUndefined();

    expect(() => getBooleanArg(null, "flag", true)).toThrowError(
      "引数「flag」が必要です（型: boolean）",
    );
    expect(() => getBooleanArg(undefined, "flag", true)).toThrowError(
      "引数「flag」が必要です（型: boolean）",
    );
  });
});

describe("coerceArgsToSchema", () => {
  it("should stringify object values when schema expects string", () => {
    const args = { content: { key: "value", number: 123 } };
    const schema = {
      type: "object",
      properties: {
        content: { type: "string" },
      },
    };
    const result = coerceArgsToSchema(args, schema);
    expect(result.content).toBe('{"key":"value","number":123}');
  });

  it("should stringify array values when schema expects string", () => {
    const args = { content: ["item1", "item2"] };
    const schema = {
      type: "object",
      properties: {
        content: { type: "string" },
      },
    };
    const result = coerceArgsToSchema(args, schema);
    expect(result.content).toBe('["item1","item2"]');
  });

  it("should leave string values as-is", () => {
    const args = { content: "hello world" };
    const schema = {
      type: "object",
      properties: {
        content: { type: "string" },
      },
    };
    const result = coerceArgsToSchema(args, schema);
    expect(result.content).toBe("hello world");
  });

  it("should leave non-string schema types as-is", () => {
    const args = { count: 42, data: { nested: true } };
    const schema = {
      type: "object",
      properties: {
        count: { type: "number" },
        data: { type: "object" },
      },
    };
    const result = coerceArgsToSchema(args, schema);
    expect(result.count).toBe(42);
    expect(result.data).toEqual({ nested: true });
  });

  it("should return args unchanged when no schema provided", () => {
    const args = { content: { key: "value" } };
    const result = coerceArgsToSchema(args, undefined);
    expect(result).toBe(args);
  });

  it("should return args unchanged when schema has no properties", () => {
    const args = { content: { key: "value" } };
    const result = coerceArgsToSchema(args, { type: "object" });
    expect(result).toBe(args);
  });

  it("should handle mixed args with some needing coercion", () => {
    const args = {
      filePath: "/path/to/file.json",
      content: { key: "value" },
      overwrite: true,
    };
    const schema = {
      type: "object",
      properties: {
        filePath: { type: "string" },
        content: { type: "string" },
        overwrite: { type: "boolean" },
      },
    };
    const result = coerceArgsToSchema(args, schema);
    expect(result.filePath).toBe("/path/to/file.json");
    expect(result.content).toBe('{"key":"value"}');
    expect(result.overwrite).toBe(true);
  });

  it("should skip args not in schema", () => {
    const args = { unknown: { key: "value" }, known: "hello" };
    const schema = {
      type: "object",
      properties: {
        known: { type: "string" },
      },
    };
    const result = coerceArgsToSchema(args, schema);
    expect(result.unknown).toEqual({ key: "value" });
    expect(result.known).toBe("hello");
  });

  it("should not coerce numbers or booleans to strings", () => {
    const args = { content: 42, flag: true };
    const schema = {
      type: "object",
      properties: {
        content: { type: "string" },
        flag: { type: "string" },
      },
    };
    const result = coerceArgsToSchema(args, schema);
    expect(result.content).toBe(42);
    expect(result.flag).toBe(true);
  });

  it("should not mutate the original args object", () => {
    const args = { content: { key: "value" } };
    const schema = {
      type: "object",
      properties: {
        content: { type: "string" },
      },
    };
    coerceArgsToSchema(args, schema);
    expect(args.content).toEqual({ key: "value" });
  });
});

describe("getNumberArg", () => {
  it("should return number argument when valid", () => {
    const args = { count: 42 };
    const result = getNumberArg(args, "count");
    expect(result).toBe(42);
  });

  it("should parse string numbers", () => {
    const args = { count: "42" };
    const result = getNumberArg(args, "count");
    expect(result).toBe(42);
  });

  it("should floor decimal numbers", () => {
    const args = { count: 42.7 };
    const result = getNumberArg(args, "count");
    expect(result).toBe(42);
  });

  it("should parse and floor string decimal numbers", () => {
    const args = { count: "42.7" };
    const result = getNumberArg(args, "count");
    expect(result).toBe(42);
  });

  it("should throw error when argument is missing", () => {
    const args = { otherArg: 42 };
    expect(() => getNumberArg(args, "count")).toThrowError(
      "引数「count」が必要です（型: number）",
    );
  });

  it("should throw error when argument is not a number", () => {
    const argsString = { count: "not-a-number" };
    const argsBoolean = { count: true };
    const argsObject = { count: {} };

    expect(() => getNumberArg(argsString, "count")).toThrowError(
      "引数「count」は有効な数値でなければなりません",
    );
    expect(() => getNumberArg(argsBoolean, "count")).toThrowError(
      "引数「count」は有効な数値でなければなりません",
    );
    expect(() => getNumberArg(argsObject, "count")).toThrowError(
      "引数「count」は有効な数値でなければなりません",
    );
  });

  it("should throw error when argument is NaN", () => {
    const args = { count: NaN };
    expect(() => getNumberArg(args, "count")).toThrowError(
      "引数「count」は有効な数値でなければなりません",
    );
  });

  it("should handle negative numbers", () => {
    const args = { count: -5 };
    const result = getNumberArg(args, "count");
    expect(result).toBe(-5);
  });

  it("should handle negative string numbers", () => {
    const args = { count: "-10" };
    const result = getNumberArg(args, "count");
    expect(result).toBe(-10);
  });

  it("should handle zero", () => {
    const args = { count: 0 };
    const result = getNumberArg(args, "count");
    expect(result).toBe(0);
  });

  it("should handle null or undefined args", () => {
    expect(() => getNumberArg(null, "count")).toThrowError(
      "引数「count」が必要です（型: number）",
    );
    expect(() => getNumberArg(undefined, "count")).toThrowError(
      "引数「count」が必要です（型: number）",
    );
  });
});

test("getOptionalStringOrStringArrayArg should return a trimmed array when an array is passed", () => {
  const result = getOptionalStringOrStringArrayArg(
    { globs: [" src/**/*.ts ", "tests/**/*.ts"] },
    "globs",
  );
  expect(result).toEqual(["src/**/*.ts", "tests/**/*.ts"]);
});

test("getOptionalStringOrStringArrayArg should return a single string when a string is passed", () => {
  const result = getOptionalStringOrStringArrayArg(
    { globs: "**/*.{ts,tsx}" },
    "globs",
  );
  expect(result).toBe("**/*.{ts,tsx}");
});

test("getOptionalStringOrStringArrayArg should restore a JSON array given as a string", () => {
  const result = getOptionalStringOrStringArrayArg(
    { globs: '["src/**/*.ts", "tests/**/*.ts"]' },
    "globs",
  );
  expect(result).toEqual(["src/**/*.ts", "tests/**/*.ts"]);
});

test("getOptionalStringOrStringArrayArg should keep a character-class glob as a single string", () => {
  const result = getOptionalStringOrStringArrayArg(
    { globs: "[abc]/*.ts" },
    "globs",
  );
  expect(result).toBe("[abc]/*.ts");
});

test("getOptionalStringOrStringArrayArg should return undefined when the argument is missing or null", () => {
  expect(
    getOptionalStringOrStringArrayArg({ other: "x" }, "globs"),
  ).toBeUndefined();
  expect(
    getOptionalStringOrStringArrayArg({ globs: null }, "globs"),
  ).toBeUndefined();
  expect(getOptionalStringOrStringArrayArg(null, "globs")).toBeUndefined();
  expect(getOptionalStringOrStringArrayArg(undefined, "globs")).toBeUndefined();
});

test("getOptionalStringOrStringArrayArg should return undefined for an empty array or blank string", () => {
  expect(
    getOptionalStringOrStringArrayArg({ globs: [] }, "globs"),
  ).toBeUndefined();
  expect(
    getOptionalStringOrStringArrayArg({ globs: "   " }, "globs"),
  ).toBeUndefined();
});

test("getOptionalStringOrStringArrayArg should throw when an array element is not a string", () => {
  expect(() =>
    getOptionalStringOrStringArrayArg({ globs: ["src/**/*.ts", 3] }, "globs"),
  ).toThrowError(
    "引数「globs」の 2 番目の要素は文字列でなければなりません（型: string[]）",
  );
});

test("getOptionalStringOrStringArrayArg should throw when an array element is blank", () => {
  expect(() =>
    getOptionalStringOrStringArrayArg(
      { globs: ["src/**/*.ts", "  "] },
      "globs",
    ),
  ).toThrowError(
    "引数「globs」の 2 番目の要素は空欄や空白のみであってはなりません",
  );
});

test("getOptionalStringOrStringArrayArg should throw when the value is neither a string nor an array", () => {
  expect(() =>
    getOptionalStringOrStringArrayArg({ globs: 42 }, "globs"),
  ).toThrowError("引数「globs」は文字列または文字列の配列でなければなりません");
});
