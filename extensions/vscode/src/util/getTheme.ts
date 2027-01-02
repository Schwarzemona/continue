// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import * as fs from "node:fs";
import * as path from "node:path";

import mergeJson from "core/util/merge";
import {
  convertTheme,
  type IVSCodeTheme,
} from "monaco-vscode-textmate-theme-converter/lib/cjs";
import * as vscode from "vscode";

/**
 * Strip comments from theme
 */

function stripInLineComment(line: string): string {
  let inString = false;
  let pCh = "";

  for (let i = 0; i < line.length - 1; i++) {
    const ch = line[i];
    const nCh = line[i + 1];

    // If we're not in a string and we see '//' this is a comment.
    if (!inString && ch === "/" && nCh === "/") {
      // Stop processing this line from here.
      return line.substring(0, i);
    }

    // Toggle inString state if we see a double quote not escaped by a backslash.
    if (ch === '"' && pCh !== "\\") {
      inString = !inString;
    }

    pCh = ch;
  }

  return line;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseThemeString(
  themeString: string | undefined,
): Record<string, unknown> | null {
  themeString = themeString
    ?.split("\n")
    .filter((line) => {
      return !line.trim().startsWith("//");
    })
    .map(stripInLineComment)
    .join("\n");
  // テーマファイルは外部入力のため unknown で受け、オブジェクトでない
  // 場合は null として扱う（従来の戻り値型が想定していた形）。
  const parsed: unknown = JSON.parse(themeString ?? "{}");
  return isRecord(parsed) ? parsed : null;
}

interface ThemeContribution {
  id: string | undefined;
  label: string | undefined;
  path: string;
}

// extension.packageJSON は any のため、contributes.themes の形を
// ここで検証してから使う。id / label が無いテーマは従来どおり
// undefined として残す（colorTheme が undefined のときの照合挙動を変えない）。
function getThemeContributions(packageJSON: unknown): ThemeContribution[] {
  if (!isRecord(packageJSON) || !isRecord(packageJSON.contributes)) {
    return [];
  }
  const themes: unknown = packageJSON.contributes.themes;
  if (!Array.isArray(themes)) {
    return [];
  }
  return themes.flatMap((theme: unknown) =>
    isRecord(theme) && typeof theme.path === "string"
      ? [
          {
            id: typeof theme.id === "string" ? theme.id : undefined,
            label: typeof theme.label === "string" ? theme.label : undefined,
            path: theme.path,
          },
        ]
      : [],
  );
}

// mergeJson は any を返すため、結果がオブジェクトであることを
// 確かめてからテーマとして扱う。null のテーマは空オブジェクトと
// 同じく「上書きなし」として渡す。
function mergeThemeJson(
  first: Record<string, unknown> | null,
  second: Record<string, unknown> | null,
): Record<string, unknown> {
  const merged: unknown = mergeJson(first ?? {}, second ?? {});
  return isRecord(merged) ? merged : {};
}

// テーマの include を辿ってベーステーマへ重ねる。include が
// 文字列でない・空・ファイルが無い場合はそこで打ち切る。
function resolveThemeIncludes(
  parsedTheme: Record<string, unknown> | null,
  themePath: string,
  currentTheme: string,
): Record<string, unknown> | null {
  let currentParsedTheme = parsedTheme;
  let currentThemePath = themePath;
  let mergedTheme = currentParsedTheme;

  for (;;) {
    const include = currentParsedTheme?.include;
    if (typeof include !== "string" || include === "") {
      break;
    }
    const themeDir = path.dirname(currentThemePath);
    const includeThemePath = path.join(themeDir, include);

    if (!fs.existsSync(includeThemePath)) {
      console.log(
        `include theme not found for ${currentTheme} looked for ${include} in ${themeDir}`,
        includeThemePath,
      );
      break;
    }

    const includeThemeString = fs.readFileSync(includeThemePath).toString();
    const includeTheme = parseThemeString(includeThemeString);
    // Merge with base theme taking precedence, then overlay current customizations
    mergedTheme = mergeThemeJson(
      mergeThemeJson({}, includeTheme), // Start with base
      mergedTheme, // Overlay with customizations
    );

    // Update for next iteration - only update path and parsed theme for include checking
    currentThemePath = includeThemePath;
    currentParsedTheme = includeTheme;
  }

  return mergedTheme;
}

export function getThemeString(): string {
  const workbenchConfig = vscode.workspace.getConfiguration();
  const themeString =
    workbenchConfig.get<string>("workbench.colorTheme") ??
    "Default Dark Modern";
  return themeString;
}

export function getTheme() {
  let currentTheme: string | undefined = undefined;
  // Get color theme from settings
  // use user settings if available
  // otherwise use default
  let colorTheme: string | undefined;

  // Get color theme from settings
  const workbenchConfig = vscode.workspace.getConfiguration();
  const autoDetectColorScheme = workbenchConfig.get<boolean>(
    "window.autoDetectColorScheme",
  );
  const autoDetectHighContrast = workbenchConfig.get<boolean>(
    "window.autoDetectHighContrast",
  );
  const activeColorTheme = vscode.window.activeColorTheme.kind;

  if (
    autoDetectColorScheme === true &&
    vscode.ColorThemeKind.Dark === activeColorTheme
  ) {
    colorTheme = workbenchConfig.get<string>(
      "workbench.preferredDarkColorTheme",
    );
  } else if (
    autoDetectColorScheme === true &&
    vscode.ColorThemeKind.Light === activeColorTheme
  ) {
    colorTheme = workbenchConfig.get<string>(
      "workbench.preferredLightColorTheme",
    );
  } else if (
    autoDetectHighContrast === true &&
    vscode.ColorThemeKind.HighContrast === activeColorTheme
  ) {
    colorTheme = workbenchConfig.get<string>(
      "workbench.preferredHighContrastColorTheme",
    );
  } else if (
    autoDetectHighContrast === true &&
    vscode.ColorThemeKind.HighContrastLight === activeColorTheme
  ) {
    colorTheme = workbenchConfig.get<string>(
      "workbench.preferredHighContrastLightColorTheme",
    );
  } else {
    colorTheme =
      workbenchConfig.get<string>("workbench.colorTheme") ??
      "Default Dark Modern";
  }

  let parsed: Record<string, unknown> | null | undefined;
  try {
    // Pass color theme to webview for syntax highlighting
    for (let i = vscode.extensions.all.length - 1; i >= 0; i--) {
      const extension = vscode.extensions.all[i];
      const themes = getThemeContributions(extension.packageJSON);
      if (themes.length > 0) {
        if (currentTheme !== undefined && currentTheme !== "") {
          break;
        }
        for (const theme of themes) {
          if (theme.id === colorTheme || theme.label === colorTheme) {
            const themePath = path.join(extension.extensionPath, theme.path);
            currentTheme = fs.readFileSync(themePath).toString();

            parsed = resolveThemeIncludes(
              parseThemeString(currentTheme),
              themePath,
              currentTheme,
            );
            break;
          }
        }
      }
    }

    if (currentTheme === undefined || currentTheme === "") {
      console.warn(`did not find any theme files for theme ${colorTheme}`);
      return undefined;
    }

    const convertedTheme = convertTheme(
      parsed as unknown as IVSCodeTheme,
    ) as unknown as {
      base: string;
      include?: string;
      colors: Record<string, string>;
    };

    convertedTheme.base = ["vs", "hc-black"].includes(convertedTheme.base)
      ? convertedTheme.base
      : activeColorTheme === vscode.ColorThemeKind.Light ||
          activeColorTheme === vscode.ColorThemeKind.HighContrastLight
        ? "vs"
        : "vs-dark";

    return convertedTheme;
  } catch (e) {
    console.log("Error loading color theme: ", e);
  }
  return undefined;
}
