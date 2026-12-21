// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
// File name: CodeSnippetsIndex.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import { vi } from "vitest";

import { testIde } from "../test/fixtures";
import {
  insertMockChunks,
  mockPathAndCacheKey,
  updateIndexAndAwaitGenerator,
} from "./test/indexing";

import { CodeSnippetsCodebaseIndex } from "./CodeSnippetsIndex";
import type { DatabaseConnection } from "./refreshIndex";
import { SqliteDb } from "./refreshIndex";
import { IndexResultType } from "./types";

describe.skip("CodeSnippetsCodebaseIndex", () => {
  let index: CodeSnippetsCodebaseIndex;
  let db: DatabaseConnection;

  async function getAllSnippets() {
    return db.all("SELECT * FROM code_snippets");
  }

  async function getAllSnippetTags() {
    return db.all("SELECT * FROM code_snippets_tags");
  }

  beforeAll(async () => {
    db = await SqliteDb.get();
    index = new CodeSnippetsCodebaseIndex(testIde);
  });

  it("should update the index and maintain expected database state", async () => {
    const mockMarkComplete = vi
      .fn()
      .mockImplementation(() => Promise.resolve()) as any;

    const mockSnippet = {
      title: "",
      content: "",
      signature: "",
      startLine: 0,
      endLine: 1,
    };

    // We mock this fn since currently in testing the directory structure to access the tree-sitter
    // binaries does not match what is in the release environment.
    vi.spyOn(
      CodeSnippetsCodebaseIndex.prototype,
      "getSnippetsInFile",
    ).mockResolvedValue([mockSnippet]);

    await insertMockChunks();

    // Compute test
    await updateIndexAndAwaitGenerator(index, "compute", mockMarkComplete);
    expect((await getAllSnippetTags()).length).toBe(1);
    expect((await getAllSnippets()).length).toBe(1);
    expect(mockMarkComplete).toHaveBeenCalledWith(
      [mockPathAndCacheKey],
      IndexResultType.Compute,
    );

    // RemoveTag test
    await updateIndexAndAwaitGenerator(index, "removeTag", mockMarkComplete);
    expect((await getAllSnippetTags()).length).toBe(0);
    expect(mockMarkComplete).toHaveBeenCalledWith(
      [mockPathAndCacheKey],
      IndexResultType.RemoveTag,
    );

    // AddTag test
    await updateIndexAndAwaitGenerator(index, "addTag", mockMarkComplete);
    expect((await getAllSnippetTags()).length).toBe(1);
    expect(mockMarkComplete).toHaveBeenCalledWith(
      [mockPathAndCacheKey],
      IndexResultType.AddTag,
    );

    // Delete test
    await updateIndexAndAwaitGenerator(index, "del", mockMarkComplete);
    expect((await getAllSnippetTags()).length).toBe(0);
    expect((await getAllSnippets()).length).toBe(0);
    expect(mockMarkComplete).toHaveBeenCalledWith(
      [mockPathAndCacheKey],
      IndexResultType.Delete,
    );
  });
});
