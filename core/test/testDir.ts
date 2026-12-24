// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import fs from "fs";
import os from "os";
import path from "path";
import { localPathOrUriToPath, localPathToUri } from "../util/pathToUri";

// Want this outside of the git repository so we can change branches in tests.
// Per-Vitest-worker isolation: VITEST_POOL_ID is unique per worker, so test
// files running concurrently in different workers never share the same
// directory (avoids ENOENT races in setUp/tearDown).
const workerId = process.env.VITEST_POOL_ID ?? "0";
export const TEST_DIR_PATH = path.join(
  os.tmpdir(),
  `testWorkspaceDir-${workerId}`,
);
export const TEST_DIR = localPathToUri(TEST_DIR_PATH); // URI

export function setUpTestDir() {
  if (fs.existsSync(TEST_DIR_PATH)) {
    fs.rmSync(TEST_DIR_PATH, { recursive: true });
  }
  fs.mkdirSync(TEST_DIR_PATH);
}

export function tearDownTestDir() {
  if (fs.existsSync(TEST_DIR_PATH)) {
    fs.rmSync(TEST_DIR_PATH, { recursive: true });
  }
}

/*
  accepts array of items in 3 formats, e.g.
  "index/" creates index directory
  "index/index.ts" creates an empty index/index.ts
  ["index/index.ts", "hello"] creates index/index.ts with contents "hello"
*/
export function addToTestDir(pathsOrUris: (string | [string, string])[]) {
  // Allow tests to use URIs or local paths
  const paths = pathsOrUris.map((val) => {
    if (Array.isArray(val)) {
      return [localPathOrUriToPath(val[0]), val[1]];
    } else {
      return localPathOrUriToPath(val);
    }
  });

  for (const p of paths) {
    const filepath = path.join(TEST_DIR_PATH, Array.isArray(p) ? p[0] : p);
    fs.mkdirSync(path.dirname(filepath), { recursive: true });

    if (Array.isArray(p)) {
      fs.writeFileSync(filepath, p[1]);
    } else if (p.endsWith("/")) {
      fs.mkdirSync(filepath, { recursive: true });
    } else {
      fs.writeFileSync(filepath, "");
    }
  }
}
