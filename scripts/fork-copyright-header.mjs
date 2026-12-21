#!/usr/bin/env node
// File name: fork-copyright-header.mjs
// © 2026 Schwarzemona All rights reserved.

/**
 * Adds a fork-authored copyright header to files that were added in this fork.
 *
 * This is separate from fork-notice.mjs: changed upstream files carry the
 * "modified" notice, while fork-authored files carry only the copyright header.
 *
 * Usage:
 *   node scripts/fork-copyright-header.mjs [--base=<ref>] [--staged] [--stage] [--dry-run]
 */

import { execFileSync } from "child_process";
import { existsSync, readFileSync, writeFileSync } from "fs";
import path from "path";

const FALLBACK_BASE = "cb273098d968906d25ee737b454f0b5f13ea2482";
const UPSTREAM_REF = "origin/main";
const COPYRIGHT = "© 2026 Schwarzemona All rights reserved.";

/**
 * Rename-detection ceiling passed to `git diff -M` via `-c diff.renameLimit`.
 * Must match fork-notice.mjs: if rename detection is skipped, git reports a
 * renamed file as separate A/D entries, which would let addHeader's
 * removeForkMarker strip a marker that fork-notice just wrote. Keeping the
 * limit identical keeps the two scripts' rename verdicts consistent.
 */
const RENAME_LIMIT = Number(process.env.FORK_NOTICE_RENAME_LIMIT) || 10000;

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
  ".scss": "block",
  ".py": "hash",
  ".sh": "hash",
  ".bash": "hash",
  ".yaml": "hash",
  ".yml": "hash",
  ".toml": "hash",
  ".ps1": "hash",
  ".xml": "xml",
  ".svg": "xml",
  ".html": "xml",
  ".htm": "xml",
};

const EXCLUDED_FILES = new Set(["FORK_CHANGES.md"]);

const EXCLUDED_DIR_PREFIXES = [
  ".continue/",
  "core/vendor/",
  "node_modules/",
  "extensions/vscode/manual-testing/",
  "extensions/vscode/out/",
  "extensions/vscode/gui/",
  "gui/dist/",
];

const EXCLUDED_PATTERNS = [
  /\.snap$/,
  /\.min\./,
  /package-lock\.json$/,
  /yarn\.lock$/,
  /\.vsix$/,
  /\.png$/,
  /\.jpg$/,
  /\.jpeg$/,
  /\.gif$/,
  /\.ico$/,
  /\.wasm$/,
  /\.config\.(js|mjs|cjs|ts)$/,
  /(^|\/)config\.ya?ml$/,
  /(^|\/)vite\.config\./,
];

function git(args) {
  return execFileSync("git", args, {
    encoding: "utf-8",
    maxBuffer: 64 * 1024 * 1024,
  });
}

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

function resolveBase() {
  try {
    const base = git(["merge-base", "HEAD", UPSTREAM_REF]).trim();
    if (base !== "") {
      return { base, source: `merge-base HEAD ${UPSTREAM_REF}` };
    }
  } catch {
    // Fall through to the pinned fallback.
  }
  return { base: FALLBACK_BASE, source: "fallback" };
}

function collectAdded(base, staged) {
  const output = git([
    "-c",
    `diff.renameLimit=${RENAME_LIMIT}`,
    "diff",
    "--name-status",
    "-M",
    base,
    ...(staged ? ["--cached"] : ["HEAD"]),
  ]);
  return output
    .split(/\r?\n/)
    .filter((line) => line.trim() !== "")
    .filter((line) => line.startsWith("A\t"))
    .map((line) => line.split("\t")[1]);
}

function isIncludedPath(file) {
  const normalized = file.split(path.sep).join("/");
  if (
    EXCLUDED_FILES.has(normalized) ||
    EXCLUDED_DIR_PREFIXES.some((prefix) => normalized.startsWith(prefix)) ||
    normalized.includes("/node_modules/")
  ) {
    return false;
  }
  return !EXCLUDED_PATTERNS.some((pattern) => pattern.test(normalized));
}

function isCommentable(file) {
  return Object.hasOwn(COMMENT_STYLE, path.extname(file).toLowerCase());
}

function headerLines(file) {
  const style = COMMENT_STYLE[path.extname(file).toLowerCase()];
  const fileNameLine = `File name: ${path.basename(file)}`;

  if (style === "block") {
    return [`/* ${fileNameLine} */`, `/* ${COPYRIGHT} */`];
  }
  if (style === "hash") {
    return [`# ${fileNameLine}`, `# ${COPYRIGHT}`];
  }
  if (style === "xml") {
    return [`<!-- ${fileNameLine} -->`, `<!-- ${COPYRIGHT} -->`];
  }
  if (style === "html") {
    return ["<!--", fileNameLine, COPYRIGHT, "-->", ""];
  }
  return [`// ${fileNameLine}`, `// ${COPYRIGHT}`];
}

function insertionIndex(lines, file) {
  let index = 0;

  if (lines[index] !== undefined && lines[index].startsWith("#!")) {
    index += 1;
  }

  if (
    [".xml", ".svg"].includes(path.extname(file).toLowerCase()) &&
    lines[index] !== undefined &&
    lines[index].trim().startsWith("<?xml")
  ) {
    index += 1;
  }

  if (
    [".html", ".htm"].includes(path.extname(file).toLowerCase()) &&
    lines[index] !== undefined &&
    lines[index].trim().toLowerCase().startsWith("<!doctype")
  ) {
    index += 1;
  }

  if (
    path.extname(file).toLowerCase() === ".md" &&
    lines[index] !== undefined &&
    lines[index].trim() === "---"
  ) {
    index += 1;
    while (index < lines.length && lines[index].trim() !== "---") {
      index += 1;
    }
    if (index < lines.length) {
      index += 1;
    }
  }

  while (index < lines.length && /^\s*\/\/\s*@ts-/.test(lines[index])) {
    index += 1;
  }

  return index;
}

function hasCopyright(lines) {
  return lines.some(
    (line, index) =>
      line.includes("File name:") &&
      lines[index + 1] !== undefined &&
      lines[index + 1].includes(COPYRIGHT),
  );
}

function removeForkMarker(lines) {
  const markerText = 'Modified in the "Continue非公式日本語版" fork';
  return lines.filter((line) => {
    const trimmed = line.trim();
    return !(
      trimmed.startsWith(`// ${markerText}`) ||
      trimmed.startsWith(`/* ${markerText}`)
    );
  });
}

function addHeader(file, dryRun) {
  const content = readFileSync(file, "utf-8");
  const eol = content.includes("\r\n") ? "\r\n" : "\n";
  const originalLines = content.split(eol);
  const lines = removeForkMarker(originalLines);

  const removedMarker = lines.length !== originalLines.length;
  const needsCopyright = !hasCopyright(lines);

  if (!removedMarker && !needsCopyright) {
    return false;
  }

  if (dryRun) {
    return true;
  }

  if (needsCopyright) {
    const header = headerLines(file);
    const index = insertionIndex(lines, file);
    lines.splice(index, 0, ...header);
  }

  writeFileSync(file, lines.join(eol), "utf-8");
  return true;
}

function main() {
  const { options, unknown } = parseArgs(process.argv.slice(2));
  if (options.help || unknown.length > 0) {
    console.log(
      "Usage: node scripts/fork-copyright-header.mjs [--base=<ref>] [--staged] [--stage] [--dry-run]",
    );
    process.exit(unknown.length > 0 ? 1 : 0);
  }

  const resolved = resolveBase();
  const base = typeof options.base === "string" ? options.base : resolved.base;
  const staged = options.staged === true;
  const dryRun = options["dry-run"] === true;
  const stage = options.stage === true;

  const added = collectAdded(base, staged);
  const targets = added
    .filter((file) => existsSync(file))
    .filter(isIncludedPath)
    .filter(isCommentable);

  const written = targets.filter((file) => addHeader(file, dryRun));
  const already = targets.length - written.length;

  console.log(
    [
      `base=${base}`,
      `mode=${dryRun ? "dry-run" : "apply"}`,
      `added=${added.length}`,
      `targets=${targets.length}`,
      `written=${written.length}`,
      `already=${already}`,
    ].join(" "),
  );

  if (dryRun) {
    targets.forEach((file) => console.log(`would-header\t${file}`));
  }

  if (stage && !dryRun) {
    if (written.length > 0) {
      git(["add", "--", ...written]);
    }
  }
}

main();
