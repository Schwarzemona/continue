#!/usr/bin/env node
// File name: fork-notice.mjs
// © 2026 Schwarzemona All rights reserved.

/**
 * Applies the Apache License 2.0 section 4(b) "you changed the files" notice to
 * every source file modified in this fork relative to the upstream state it
 * carries, and regenerates the generated sections of FORK_CHANGES.md.
 *
 * Only files that exist upstream were changed, so fork-authored files carry no
 * marker and are covered by the added-files list instead.
 *
 * The diff base defaults to `git merge-base HEAD origin/main` (the upstream
 * mirror branch), so it follows upstream syncs automatically.
 *
 * Usage:
 *   node scripts/fork-notice.mjs [--base=<ref>] [--position=top|bottom]
 *                               [--dry-run] [--check] [--write-md] [--revert]
 *                               [--staged] [--stage]
 *
 * Examples:
 *   node scripts/fork-notice.mjs --dry-run      # preview the target list
 *   node scripts/fork-notice.mjs                # insert markers (idempotent)
 *   node scripts/fork-notice.mjs --revert       # drop every marker line again
 *   node scripts/fork-notice.mjs --staged --write-md --stage
 *                                              # apply staged changes and stage output
 */

import { execFileSync } from "child_process";
import { existsSync, readFileSync, writeFileSync } from "fs";
import path from "path";

/** Fallback only: used when the upstream tracking branch cannot be resolved. */
const FALLBACK_BASE = "cb273098d968906d25ee737b454f0b5f13ea2482";

/**
 * Upstream is mirrored into this repo's `main` branch, and the fork branch merges
 * that mirror, so the newest common ancestor is the last upstream state we carry.
 */
const UPSTREAM_REF = "origin/main";

/**
 * Resolves the diff base. Prefers `merge-base HEAD origin/main` so that the base
 * follows upstream syncs automatically, and falls back to a pinned commit.
 * @returns {{ base: string, source: string }}
 */
function resolveBase() {
  try {
    const base = git(["merge-base", "HEAD", UPSTREAM_REF]).trim();
    if (base !== "") {
      return { base, source: `merge-base HEAD ${UPSTREAM_REF}` };
    }
  } catch {
    // fall through to the pinned commit
  }
  return { base: FALLBACK_BASE, source: "pinned fallback" };
}

const MARKER_TEXT =
  'Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md';

/**
 * Rename-detection ceiling passed to `git diff -M` via `-c diff.renameLimit`.
 * git aborts rename detection (and prints "exhaustive rename detection was
 * skipped due to too many files") once the changed-file count exceeds this
 * limit, which would silently drop renames from the `renamed` bucket. The
 * default is set well above the fork's current changed-file count so the
 * warning stays gone; override with FORK_NOTICE_RENAME_LIMIT if it grows.
 */
const RENAME_LIMIT = Number(process.env.FORK_NOTICE_RENAME_LIMIT) || 10000;

const MD_PATH = "FORK_CHANGES.md";

/** Comment style per extension. Files outside this map cannot carry a marker. */
const COMMENT_STYLE = {
  ".ts": "line",
  ".mts": "line",
  ".cts": "line",
  ".tsx": "line",
  ".js": "line",
  ".jsx": "line",
  ".mjs": "line",
  ".cjs": "line",
  ".css": "block",
};

/** Vendored / generated trees that must not carry a fork marker. */
const EXCLUDED_DIR_PREFIXES = [
  "core/vendor/",
  "node_modules/",
  "extensions/vscode/out/",
  "extensions/vscode/gui/",
  "gui/dist/",
];

const EXCLUDED_PATTERNS = [/\.snap$/, /\.min\./];

/**
 * Runs git and returns stdout as text.
 * @param {string[]} args
 * @returns {string}
 */
function git(args) {
  return execFileSync("git", args, {
    encoding: "utf-8",
    maxBuffer: 64 * 1024 * 1024,
  });
}

/**
 * Parses `--flag=value` / `--flag` style arguments.
 * @param {string[]} argv
 * @returns {{ options: Record<string, string | boolean>, unknown: string[] }}
 */
function parseArgs(argv) {
  const options = {};
  const unknown = [];
  argv.forEach((entry) => {
    if (!entry.startsWith("--")) {
      unknown.push(entry);
      return;
    }
    const eq = entry.indexOf("=");
    if (eq === -1) {
      options[entry.slice(2)] = true;
      return;
    }
    options[entry.slice(2, eq)] = entry.slice(eq + 1);
  });
  return { options, unknown };
}

/**
 * Lists files changed between the base commit and HEAD or the index.
 * @param {string} base
 * @param {boolean} staged
 * @returns {{ added: string[], modified: string[], deleted: string[], renamed: string[] }}
 */
function collectChanges(base, staged) {
  const output = git([
    "-c",
    `diff.renameLimit=${RENAME_LIMIT}`,
    "diff",
    "--name-status",
    "-M",
    base,
    ...(staged ? ["--cached"] : ["HEAD"]),
  ]);
  const buckets = { added: [], modified: [], deleted: [], renamed: [] };

  output
    .split(/\r?\n/)
    .filter((line) => line.trim() !== "")
    .forEach((line) => {
      const columns = line.split("\t");
      const status = columns[0].charAt(0);
      if (status === "A") {
        buckets.added.push(columns[1]);
      } else if (status === "D") {
        buckets.deleted.push(columns[1]);
      } else if (status === "R") {
        buckets.renamed.push(columns[columns.length - 1]);
      } else {
        buckets.modified.push(columns[1]);
      }
    });

  return buckets;
}

/**
 * Whether a path is outside the excluded directories/patterns.
 * @param {string} file
 * @returns {boolean}
 */
function isIncludedPath(file) {
  const normalized = file.split(path.sep).join("/");
  if (
    EXCLUDED_DIR_PREFIXES.some((prefix) => normalized.startsWith(prefix)) ||
    normalized.includes("/node_modules/")
  ) {
    return false;
  }
  return !EXCLUDED_PATTERNS.some((pattern) => pattern.test(normalized));
}

/**
 * Whether a path can carry a comment marker.
 * @param {string} file
 * @returns {boolean}
 */
function isCommentable(file) {
  return Object.hasOwn(COMMENT_STYLE, path.extname(file));
}

/**
 * Builds the marker line for a given file.
 * @param {string} file
 * @returns {string}
 */
function markerLineFor(file) {
  return COMMENT_STYLE[path.extname(file)] === "block"
    ? `/* ${MARKER_TEXT} */`
    : `// ${MARKER_TEXT}`;
}

/**
 * Index where the marker must be inserted so that existing shebangs and
 * TypeScript directive comments stay on their required lines.
 * @param {string[]} lines
 * @param {"top" | "bottom"} position
 * @returns {number}
 */
function insertionIndex(lines, position) {
  if (position === "bottom") {
    let last = lines.length - 1;
    while (last >= 0 && lines[last].trim() === "") {
      last -= 1;
    }
    return last + 1;
  }
  let index = 0;
  if (lines[0] !== undefined && lines[0].startsWith("#!")) {
    index = 1;
  }
  while (index < lines.length && /^\s*\/\/\s*@ts-/.test(lines[index])) {
    index += 1;
  }
  return index;
}

/**
 * Removes fork marker lines from every tracked commentable file, whatever base
 * was used when they were inserted. Safe because no other line can equal a marker.
 * @returns {number} number of files reverted
 */
function revertAll() {
  const files = git(["ls-files"])
    .split(/\r?\n/)
    .filter(
      (file) => file !== "" && isCommentable(file) && isIncludedPath(file),
    );

  return files.reduce((count, file) => {
    if (!existsSync(file)) {
      return count;
    }
    const markerLine = markerLineFor(file);
    const lines = readFileSync(file, "utf-8").split("\n");
    if (!lines.some((line) => line.trim() === markerLine)) {
      return count;
    }
    writeFileSync(
      file,
      lines.filter((line) => line.trim() !== markerLine).join("\n"),
      "utf-8",
    );
    return count + 1;
  }, 0);
}

/**
 * Reports the marker state of one file.
 * @param {string} file
 * @param {"top" | "bottom"} position
 * @returns {{ file: string, state: "ok" | "missing" | "misplaced" }}
 */
function inspectFile(file, position) {
  const content = readFileSync(file, "utf-8");
  const lines = content.split("\n");
  const markerLine = markerLineFor(file);
  const index = lines.findIndex((line) => line.trim() === markerLine);

  if (index === -1) {
    return { file, state: "missing" };
  }
  if (insertionIndex(lines, position) !== index) {
    return { file, state: "misplaced" };
  }
  return { file, state: "ok" };
}

/**
 * Inserts the marker into one file unless it is already present.
 * @param {string} file
 * @param {"top" | "bottom"} position
 * @returns {boolean} true when the file was written
 */
function markFile(file, position) {
  const content = readFileSync(file, "utf-8");
  const lines = content.split("\n");
  const markerLine = markerLineFor(file);

  if (lines.some((line) => line.trim() === markerLine)) {
    return false;
  }

  const index = insertionIndex(lines, position);
  lines.splice(index, 0, markerLine);
  writeFileSync(file, lines.join("\n"), "utf-8");
  return true;
}

/**
 * Escapes backticks so lists can be embedded in fenced blocks.
 * @param {string[]} items
 * @returns {string}
 */
function toFencedList(items) {
  const body = [...items].sort((a, b) => a.localeCompare(b));
  return "```text\n" + body.join("\n") + "\n```";
}

/**
 * Collapses a long path list into per-directory summaries so that the generated
 * markdown stays readable (e.g. wholesale removals of upstream directories).
 * @param {string[]} items
 * @returns {string[]}
 */
function collapseByDirectory(items) {
  const groups = new Map();
  items.forEach((item) => {
    const idx = item.lastIndexOf("/");
    const dir = idx === -1 ? "." : item.slice(0, idx);
    groups.set(dir, (groups.get(dir) ?? 0) + 1);
  });
  return [...groups.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([dir, count]) => (count === 1 ? `${dir}/` : `${dir}/ (${count})`));
}

/** Everything after this sentinel is rewritten on every --write-md run. */
const GENERATED_MARK = "<!-- fork-notice:generated -->";

/**
 * Builds the generated part of the markdown document.
 * @param {{ added: string[], modified: string[], deleted: string[] }} buckets
 * @param {string[]} nonCommentable
 * @param {string} base
 * @param {string} baseRef
 * @returns {string}
 */
function renderGenerated(buckets, nonCommentable, base, baseRef) {
  const sections = [
    ["変更したファイル", toFencedList(buckets.modified)],
    ["追加したファイル", toFencedList(buckets.added)],
    [
      "削除したファイル（ディレクトリ単位に集約）",
      toFencedList(collapseByDirectory(buckets.deleted)),
    ],
    [
      "コメントを付与できない変更ファイル",
      "JSON・Markdown・設定ファイルなどはこの一覧による通知で代替しています。",
      toFencedList(nonCommentable),
    ],
  ];

  const body = sections
    .map(([heading, ...parts]) => `## ${heading}\n\n${parts.join("\n\n")}`)
    .join("\n\n");

  return (
    `基準点: \`${base}\`（\`${baseRef}\` との共通祖先）\n\n` +
    "この下は `node scripts/fork-notice.mjs --write-md` が生成します。手で編集しないでください。\n\n" +
    `${body}\n`
  );
}

/**
 * Keeps the hand-written part of the document and replaces everything after the
 * sentinel, so regeneration can never leave duplicated or orphaned sections.
 * @param {string} content
 * @param {string} generated
 * @returns {string}
 */
function replaceGenerated(content, generated) {
  const at = content.indexOf(GENERATED_MARK);
  if (at === -1) {
    return `${content.trimEnd()}\n\n${GENERATED_MARK}\n\n${generated}`;
  }
  return `${content.slice(0, at + GENERATED_MARK.length)}\n\n${generated}`;
}

function main() {
  const { options, unknown } = parseArgs(process.argv.slice(2));
  if (options.help || unknown.length > 0) {
    console.log(
      "Usage: node scripts/fork-notice.mjs [--base=<ref>] [--position=top|bottom] [--dry-run] [--check] [--write-md] [--revert]",
    );
    process.exit(unknown.length > 0 ? 1 : 0);
  }

  const resolved = resolveBase();
  const base = typeof options.base === "string" ? options.base : resolved.base;
  const baseSource =
    typeof options.base === "string" ? "--base option" : resolved.source;
  const position = options.position === "bottom" ? "bottom" : "top";
  const dryRun = options["dry-run"] === true;
  const check = options.check === true;
  const writeMd = options["write-md"] === true;
  const staged = options.staged === true;
  const stage = options.stage === true;

  if (options.revert === true) {
    console.log(`reverted=${revertAll()}`);
    return;
  }

  const buckets = collectChanges(base, staged);
  const changedExisting = [
    ...buckets.modified,
    ...buckets.added,
    ...buckets.renamed,
  ].filter((file) => existsSync(file));

  const markerCandidates = [...buckets.modified, ...buckets.renamed].filter(
    (file) => existsSync(file),
  );

  const targets = markerCandidates.filter(
    (file) => isIncludedPath(file) && isCommentable(file),
  );
  const nonCommentable = changedExisting
    .filter((file) => !isCommentable(file))
    .filter(isIncludedPath);

  const excludedInDiff = changedExisting.filter(
    (file) => !isIncludedPath(file),
  );

  if (check) {
    const offenders = targets
      .map((file) => inspectFile(file, position))
      .filter((entry) => entry.state !== "ok");
    offenders.forEach(({ file, state }) => console.log(`${state}\t${file}`));
    console.log(
      `checked=${targets.length} offenders=${offenders.length} base=${base} position=${position}`,
    );
    process.exit(offenders.length === 0 ? 0 : 1);
  }

  const written = dryRun
    ? []
    : targets.filter((file) => markFile(file, position));
  const alreadyMarked = targets.length - written.length;

  console.log(
    [
      `base=${base}`,
      `baseSource=${baseSource}`,
      `position=${position}`,
      `mode=${dryRun ? "dry-run" : "apply"}`,
      `targets=${targets.length}`,
      `written=${written.length}`,
      `already=${alreadyMarked}`,
      `noncommentable=${nonCommentable.length}`,
      `excluded=${excludedInDiff.length}`,
      `added=${buckets.added.filter(existsSync).length}`,
      `modified=${buckets.modified.filter(existsSync).length}`,
      `deleted=${buckets.deleted.length}`,
    ].join(" "),
  );

  if (dryRun) {
    targets
      .map((file) => inspectFile(file, position))
      .filter((entry) => entry.state === "missing")
      .forEach(({ file }) => console.log(`would-mark\t${file}`));
  }

  if (writeMd) {
    const initial = existsSync(MD_PATH)
      ? readFileSync(MD_PATH, "utf-8")
      : `# このフォークで変更したファイル一覧\n\nApache License 2.0 第4条(b) に基づく通知です。\n`;
    writeFileSync(
      MD_PATH,
      replaceGenerated(
        initial,
        renderGenerated(
          buckets,
          nonCommentable,
          base,
          typeof options.base === "string"
            ? String(options.base)
            : UPSTREAM_REF,
        ),
      ),
      "utf-8",
    );
    console.log(`wrote ${MD_PATH}`);
  }

  if (stage && !dryRun) {
    git(["add", "--", ...written, MD_PATH]);
  }
}

main();
