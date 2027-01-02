// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type * as Handlebars from "handlebars";
import { v4 as uuidv4 } from "uuid";

export type HandlebarsType = typeof Handlebars;

function convertToLetter(num: number): string {
  let result = "";
  while (num > 0) {
    const remainder = (num - 1) % 26;
    result = String.fromCharCode(97 + remainder) + result;
    num = Math.floor((num - 1) / 26);
  }
  return result;
}

export function registerHelpers(
  handlebars: HandlebarsType,
  helpers: [string, Handlebars.HelperDelegate][],
): Record<string, Promise<string>> {
  const promises: Record<string, Promise<string>> = {};

  for (const [name, helper] of helpers) {
    handlebars.registerHelper(name, (...args) => {
      const id = uuidv4();
      // HelperDelegate の戻り値は any。string / Promise<string> /
      // SafeString のいずれも文字列化して Promise<string> に揃える。
      const result: unknown = helper(...args);
      promises[id] = Promise.resolve(result).then((value) =>
        typeof value === "string" ? value : String(value),
      );
      return `__${id}__`;
    });
  }

  return promises;
}

export async function prepareTemplatedFilepaths(
  handlebars: HandlebarsType,
  template: string,
  inputData: Record<string, string>,
  ctxProviderNames: string[],
  readFile: (filepath: string) => Promise<string>,
  getUriFromPath: (path: string) => Promise<string | undefined>,
) {
  // First, replace filepaths with letters to avoid escaping issues
  const ast = handlebars.parse(template);

  const filepathLetters = new Map<string, string>();
  const requiredContextProviders = new Set<string>();
  let withLetterKeys = template;

  let letterIndex = 1;

  for (const statement of ast.body) {
    if (statement.type !== "MustacheStatement") {
      continue;
    }
    // `Statement` は union ではなく `path` を持たないため、型述語で絞る。
    // handlebars の AST は Literal にも `original` を持つが、型定義には無いので
    // PathExpression として扱う（実行時の挙動は変更しない）。
    const node = statement as hbs.AST.MustacheStatement;
    const originalNodeVal = (node.path as hbs.AST.PathExpression).original;
    if (originalNodeVal.toLowerCase() === "input") {
      continue;
    }
    const isFilepath = !ctxProviderNames.includes(originalNodeVal);

    if (isFilepath) {
      const letter = convertToLetter(letterIndex);

      filepathLetters.set(letter, originalNodeVal);

      withLetterKeys = withLetterKeys.replace(
        new RegExp(`{{\\s*${originalNodeVal}\\s*}}`),
        `{{${letter}}}`,
      );

      letterIndex++;
    } else {
      requiredContextProviders.add(originalNodeVal);
    }
  }

  // Then, resolve the filepaths to their actual content and add to template data
  // Fallback to simple error string if file read fails
  const templateData = { ...inputData };

  for (const [letter, filepath] of filepathLetters.entries()) {
    try {
      const uri = await getUriFromPath(filepath);
      if (uri !== undefined && uri !== "") {
        const fileContents = await readFile(uri);
        templateData[letter] = fileContents;
      } else {
        throw new Error(`File not found: ${filepath}`);
      }
    } catch (e) {
      console.error(`Error reading file in prompt file ${filepath}:`, e);
      templateData[letter] = `[Error reading file "${filepath}"]`;
    }
  }

  return { withLetterKeys, templateData, requiredContextProviders };
}

export async function resolveHelperPromises(
  renderedString: string,
  promises: Record<string, Promise<string>>,
): Promise<string> {
  await Promise.all(Object.values(promises));

  for (const id in promises) {
    renderedString = renderedString.replace(`__${id}__`, await promises[id]);
  }

  return renderedString;
}
