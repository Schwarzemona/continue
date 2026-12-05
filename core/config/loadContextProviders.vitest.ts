// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { beforeEach, describe, expect, it, vi } from "vitest";
import { contextProviderClassFromName } from "../context/providers";
import { BaseContextProvider } from "../context";
import { loadConfigContextProviders } from "./loadContextProviders";

// Mock the contextProviderClassFromName function
vi.mock("../context/providers", () => ({
  contextProviderClassFromName: vi.fn(),
}));

vi.mock("../context/providers/DocsContextProvider", () => {
  const MockDocsContextProvider = vi.fn().mockImplementation(function (
    this: any,
    options: any,
  ) {
    this.description = { title: "docs" };
    this.options = options;
  });
  (MockDocsContextProvider as any).description = { title: "docs" };
  return { default: MockDocsContextProvider };
});

vi.mock("../context/providers/ProblemsContextProvider", () => {
  const MockProblemsContextProvider = vi.fn().mockImplementation(function (
    this: any,
    options: any,
  ) {
    this.description = { title: "problems" };
    this.options = options;
  });
  (MockProblemsContextProvider as any).description = { title: "problems" };
  return { default: MockProblemsContextProvider };
});

vi.mock("../context/providers/TerminalContextProvider", () => {
  const MockTerminalContextProvider = vi.fn().mockImplementation(function (
    this: any,
    options: any,
  ) {
    this.description = { title: "terminal" };
    this.options = options;
  });
  (MockTerminalContextProvider as any).description = { title: "terminal" };
  return { default: MockTerminalContextProvider };
});

const mockedContextProviderClassFromName = vi.mocked(
  contextProviderClassFromName,
);

/**
 * Test mocks are plain `vi.fn()` constructor functions rather than real
 * `BaseContextProvider` subclasses, so a cast is needed to feed them to the
 * mocked `contextProviderClassFromName` return type.
 */
const asProviderClass = (mock: unknown) =>
  mock as unknown as typeof BaseContextProvider;

/** Helper that produces a mocked provider class with a fixed `description.title`. */
function makeMockProviderClass(title: string) {
  return vi.fn().mockImplementation(function (this: any, options: any) {
    this.description = { title };
    this.options = options;
  });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("loadConfigContextProviders", () => {
  it("returns no providers when config is undefined and hasDocs is false", () => {
    const result = loadConfigContextProviders(undefined, false, "vscode");

    expect(result.errors).toEqual([]);
    expect(result.providers).toHaveLength(0);
  });

  it("returns no providers when config is an empty array and hasDocs is false", () => {
    const result = loadConfigContextProviders([], false, "vscode");

    expect(result.errors).toEqual([]);
    expect(result.providers).toHaveLength(0);
  });

  it("adds docs provider when hasDocs is true", () => {
    const result = loadConfigContextProviders([], true, "vscode");

    expect(result.errors).toEqual([]);
    const titles = result.providers.map((p) => p.description.title);
    expect(titles).toEqual(["docs"]);
  });

  it("does not duplicate docs when already present in config", () => {
    const DocsClass = makeMockProviderClass("docs");
    mockedContextProviderClassFromName.mockReturnValue(
      asProviderClass(DocsClass),
    );

    const config = [
      { provider: "docs", name: "custom-docs", params: { someParam: 1 } },
    ];

    const result = loadConfigContextProviders(config, true, "vscode");

    expect(result.errors).toEqual([]);
    const docsProviders = result.providers.filter(
      (p) => p.description.title === "docs",
    );
    expect(docsProviders).toHaveLength(1);
    expect(DocsClass).toHaveBeenCalledWith({
      name: "custom-docs",
      someParam: 1,
    });
  });

  it("excludes problems and terminal providers on jetbrains", () => {
    mockedContextProviderClassFromName
      .mockReturnValueOnce(asProviderClass(makeMockProviderClass("problems")))
      .mockReturnValueOnce(asProviderClass(makeMockProviderClass("terminal")))
      .mockReturnValueOnce(asProviderClass(makeMockProviderClass("diff")));

    const config = [
      { provider: "problems", name: "problems", params: {} },
      { provider: "terminal", name: "terminal", params: {} },
      { provider: "diff", name: "diff", params: {} },
    ];

    const result = loadConfigContextProviders(config, false, "jetbrains");

    expect(result.errors).toEqual([]);
    const titles = result.providers.map((p) => p.description.title);
    expect(titles).toEqual(["diff"]);
  });
});

describe("loadConfigContextProviders with valid config", () => {
  it("instantiates a configured provider with its params", () => {
    const MockProvider = makeMockProviderClass("custom-provider");
    mockedContextProviderClassFromName.mockReturnValue(
      asProviderClass(MockProvider),
    );

    const config = [
      {
        provider: "custom-provider",
        name: "my-custom-provider",
        params: {
          apiKey: "test-key",
          baseUrl: "https://api.example.com",
        },
      },
    ];

    const result = loadConfigContextProviders(config, false, "vscode");

    expect(result.errors).toEqual([]);
    expect(mockedContextProviderClassFromName).toHaveBeenCalledWith(
      "custom-provider",
    );
    expect(MockProvider).toHaveBeenCalledWith({
      name: "my-custom-provider",
      apiKey: "test-key",
      baseUrl: "https://api.example.com",
    });

    expect(result.providers).toHaveLength(1);
    const custom = result.providers[0] as any;
    expect(custom.description.title).toBe("custom-provider");
    expect(custom.options).toEqual({
      name: "my-custom-provider",
      apiKey: "test-key",
      baseUrl: "https://api.example.com",
    });
  });

  it("loads multiple configured providers in order", () => {
    const P1 = makeMockProviderClass("provider-1");
    const P2 = makeMockProviderClass("provider-2");
    mockedContextProviderClassFromName
      .mockReturnValueOnce(asProviderClass(P1))
      .mockReturnValueOnce(asProviderClass(P2));

    const config = [
      {
        provider: "provider-1",
        name: "first",
        params: { setting1: "value1" },
      },
      {
        provider: "provider-2",
        name: "second",
        params: { setting2: "value2" },
      },
    ];

    const result = loadConfigContextProviders(config, false, "vscode");

    expect(result.errors).toEqual([]);
    expect(result.providers).toHaveLength(2);
    expect(result.providers.map((p) => p.description.title)).toEqual([
      "provider-1",
      "provider-2",
    ]);
    expect(P1).toHaveBeenCalledWith({ name: "first", setting1: "value1" });
    expect(P2).toHaveBeenCalledWith({ name: "second", setting2: "value2" });
  });

  it("passes empty options when config params are empty", () => {
    const MockProvider = makeMockProviderClass("no-params-provider");
    mockedContextProviderClassFromName.mockReturnValue(
      asProviderClass(MockProvider),
    );

    const config = [
      {
        provider: "no-params-provider",
        name: "simple",
        params: {},
      },
    ];

    const result = loadConfigContextProviders(config, false, "vscode");

    expect(result.errors).toEqual([]);
    expect(MockProvider).toHaveBeenCalledWith({ name: "simple" });
  });

  it("handles config without a params property", () => {
    const MockProvider = makeMockProviderClass("provider-without-params");
    mockedContextProviderClassFromName.mockReturnValue(
      asProviderClass(MockProvider),
    );

    const config = [
      {
        provider: "provider-without-params",
        name: "minimal",
      } as any,
    ];

    const result = loadConfigContextProviders(config, false, "vscode");

    expect(result.errors).toEqual([]);
    expect(MockProvider).toHaveBeenCalledWith({ name: "minimal" });
  });

  it("treats unknown configured provider as an error and skips it", () => {
    mockedContextProviderClassFromName.mockReturnValue(undefined);

    const config = [
      {
        provider: "unknown-provider",
        name: "test",
        params: {},
      },
    ];

    const result = loadConfigContextProviders(config, false, "vscode");

    expect(result.errors).toEqual([
      {
        fatal: false,
        message: "Unknown context provider unknown-provider",
      },
    ]);
    expect(result.providers).toHaveLength(0);
    expect(mockedContextProviderClassFromName).toHaveBeenCalledWith(
      "unknown-provider",
    );
  });

  it("records an error for each unknown configured provider", () => {
    mockedContextProviderClassFromName.mockReturnValue(undefined);

    const config = [
      { provider: "unknown-1", name: "a", params: {} },
      { provider: "unknown-2", name: "b", params: {} },
    ];

    const result = loadConfigContextProviders(config, false, "vscode");

    expect(result.errors).toEqual([
      { fatal: false, message: "Unknown context provider unknown-1" },
      { fatal: false, message: "Unknown context provider unknown-2" },
    ]);
    expect(result.providers).toHaveLength(0);
  });

  it("loads configured providers that resolve and skips unknown ones", () => {
    const MockValid = makeMockProviderClass("valid-provider");
    mockedContextProviderClassFromName
      .mockReturnValueOnce(asProviderClass(MockValid))
      .mockReturnValueOnce(undefined);

    const config = [
      {
        provider: "valid-provider",
        name: "valid",
        params: { key: "value" },
      },
      { provider: "invalid-provider", name: "invalid", params: {} },
    ];

    const result = loadConfigContextProviders(config, false, "vscode");

    expect(result.errors).toEqual([
      { fatal: false, message: "Unknown context provider invalid-provider" },
    ]);
    expect(result.providers).toHaveLength(1);
    expect(MockValid).toHaveBeenCalledWith({ name: "valid", key: "value" });
  });
});

describe("loadConfigContextProviders edge cases", () => {
  it("rethrows constructor errors", () => {
    const Failing = vi.fn().mockImplementation(function () {
      throw new Error("Provider construction failed");
    }) as any;

    mockedContextProviderClassFromName.mockReturnValue(
      asProviderClass(Failing),
    );

    const config = [
      { provider: "failing-provider", name: "failing", params: {} },
    ];

    expect(() => loadConfigContextProviders(config, false, "vscode")).toThrow(
      "Provider construction failed",
    );
  });

  it("reports an error when a config entry maps to a null provider class", () => {
    mockedContextProviderClassFromName.mockReturnValue(undefined);

    const config = [{ provider: "null-provider", name: "null", params: {} }];

    const result = loadConfigContextProviders(config, false, "vscode");

    expect(result.errors).toEqual([
      { fatal: false, message: "Unknown context provider null-provider" },
    ]);
    expect(result.providers).toHaveLength(0);
  });

  it("does not inject implicit providers; providers come only from config and docs flag", () => {
    const FileCustom = makeMockProviderClass("file");
    mockedContextProviderClassFromName.mockReturnValue(
      asProviderClass(FileCustom),
    );

    const config = [
      {
        provider: "custom-file",
        name: "my-file-provider",
        params: { customParam: "value" },
      },
    ];

    const result = loadConfigContextProviders(config, false, "vscode");

    expect(result.errors).toEqual([]);
    expect(result.providers).toHaveLength(1);
    const fileProvider = result.providers[0] as any;
    expect(fileProvider.description.title).toBe("file");
    expect(fileProvider.customProperty).toBeUndefined();
    expect(fileProvider.options).toEqual({
      name: "my-file-provider",
      customParam: "value",
    });
  });
});
