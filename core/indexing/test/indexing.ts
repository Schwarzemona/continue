// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { IndexTag } from "../..";
import type { IContinueServerClient } from "../../continueServer/interface";
import { ChunkCodebaseIndex } from "../chunk/ChunkCodebaseIndex";
import type { CodebaseIndex, RefreshIndexResults } from "../types";

import { testIde } from "../../test/fixtures";
import { addToTestDir, TEST_DIR } from "../../test/testDir";
import { tagToString } from "../utils";

export const mockFilename = "test.py";
export const mockPathAndCacheKey = {
  path: `${TEST_DIR}/${mockFilename}`,
  cacheKey: "abc123",
};

export const mockFileContents = `\
def main():
  print("Hello, world!")

class Foo:
  def __init__(self, bar: str):
      self.bar = bar
`;

export const mockTag: IndexTag = {
  branch: "main",
  directory: "/",
  artifactId: "artifactId",
};

export const mockTagString = tagToString(mockTag);

export const testContinueServerClient = {
  connected: false,
  getFromIndexCache: vi.fn(),
} as unknown as IContinueServerClient;

const mockContinueServerClient = {
  connected: false,
  getFromIndexCache: vi.fn(),
} as unknown as IContinueServerClient;

const mockResults: RefreshIndexResults = {
  compute: [],
  addTag: [],
  removeTag: [],
  del: [],
};

const mockMarkComplete = vi
  .fn()
  .mockImplementation(() => Promise.resolve()) as any;

export async function insertMockChunks() {
  const index = new ChunkCodebaseIndex(
    testIde.readFile.bind(testIde),
    mockContinueServerClient,
    1000,
  );

  addToTestDir([[mockFilename, mockFileContents]]);

  await updateIndexAndAwaitGenerator(index, "compute", mockMarkComplete);
  await updateIndexAndAwaitGenerator(index, "addTag", mockMarkComplete);
}

export async function updateIndexAndAwaitGenerator(
  index: CodebaseIndex,
  resultType: keyof RefreshIndexResults,
  markComplete: any,
  tag: IndexTag = mockTag,
) {
  const computeGenerator = index.update(
    tag,
    { ...mockResults, [resultType]: [mockPathAndCacheKey] },
    markComplete,
    "test-repo",
  );

  // 生成器を最後まで消費する
  while ((await computeGenerator.next()).done !== true) {
    // noop
  }
}
