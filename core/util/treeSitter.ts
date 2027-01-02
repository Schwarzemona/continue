// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import fs from "node:fs";
import path from "path";

// web-tree-sitter 0.27 exports named members and renames `SyntaxNode` to `Node`.
import type { Node as SyntaxNode, Tree } from "web-tree-sitter";
import { Language, Parser, Query } from "web-tree-sitter";
import type { FileSymbolMap, IDE, SymbolWithRange } from "..";
import { getUriFileExtension } from "./uri";

export enum LanguageName {
  CPP = "cpp",
  C_SHARP = "c_sharp",
  C = "c",
  CSS = "css",
  PHP = "php",
  BASH = "bash",
  JSON = "json",
  TYPESCRIPT = "typescript",
  TSX = "tsx",
  ELM = "elm",
  JAVASCRIPT = "javascript",
  PYTHON = "python",
  ELISP = "elisp",
  ELIXIR = "elixir",
  GO = "go",
  EMBEDDED_TEMPLATE = "embedded_template",
  HTML = "html",
  JAVA = "java",
  LUA = "lua",
  OCAML = "ocaml",
  QL = "ql",
  RESCRIPT = "rescript",
  RUBY = "ruby",
  RUST = "rust",
  SYSTEMRDL = "systemrdl",
  TOML = "toml",
  SOLIDITY = "solidity",
}

// 未登録の拡張子では undefined になるため Partial とする。
export const supportedLanguages: Partial<Record<string, LanguageName>> = {
  cpp: LanguageName.CPP,
  hpp: LanguageName.CPP,
  cc: LanguageName.CPP,
  cxx: LanguageName.CPP,
  hxx: LanguageName.CPP,
  cp: LanguageName.CPP,
  hh: LanguageName.CPP,
  inc: LanguageName.CPP,
  // Depended on this PR: https://github.com/tree-sitter/tree-sitter-cpp/pull/173
  // ccm: LanguageName.CPP,
  // c++m: LanguageName.CPP,
  // cppm: LanguageName.CPP,
  // cxxm: LanguageName.CPP,
  cs: LanguageName.C_SHARP,
  c: LanguageName.C,
  h: LanguageName.C,
  css: LanguageName.CSS,
  php: LanguageName.PHP,
  phtml: LanguageName.PHP,
  php3: LanguageName.PHP,
  php4: LanguageName.PHP,
  php5: LanguageName.PHP,
  php7: LanguageName.PHP,
  phps: LanguageName.PHP,
  "php-s": LanguageName.PHP,
  bash: LanguageName.BASH,
  sh: LanguageName.BASH,
  json: LanguageName.JSON,
  ts: LanguageName.TYPESCRIPT,
  mts: LanguageName.TYPESCRIPT,
  cts: LanguageName.TYPESCRIPT,
  tsx: LanguageName.TSX,
  // vue: LanguageName.VUE,  // tree-sitter-vue parser is broken
  // The .wasm file being used is faulty, and yaml is split line-by-line anyway for the most part
  // yaml: LanguageName.YAML,
  // yml: LanguageName.YAML,
  elm: LanguageName.ELM,
  js: LanguageName.JAVASCRIPT,
  jsx: LanguageName.JAVASCRIPT,
  mjs: LanguageName.JAVASCRIPT,
  cjs: LanguageName.JAVASCRIPT,
  py: LanguageName.PYTHON,
  // ipynb: LanguageName.PYTHON, // It contains Python, but the file format is a ton of JSON.
  pyw: LanguageName.PYTHON,
  pyi: LanguageName.PYTHON,
  el: LanguageName.ELISP,
  emacs: LanguageName.ELISP,
  ex: LanguageName.ELIXIR,
  exs: LanguageName.ELIXIR,
  go: LanguageName.GO,
  eex: LanguageName.EMBEDDED_TEMPLATE,
  heex: LanguageName.EMBEDDED_TEMPLATE,
  leex: LanguageName.EMBEDDED_TEMPLATE,
  html: LanguageName.HTML,
  htm: LanguageName.HTML,
  java: LanguageName.JAVA,
  lua: LanguageName.LUA,
  luau: LanguageName.LUA,
  ocaml: LanguageName.OCAML,
  ml: LanguageName.OCAML,
  mli: LanguageName.OCAML,
  ql: LanguageName.QL,
  res: LanguageName.RESCRIPT,
  resi: LanguageName.RESCRIPT,
  rb: LanguageName.RUBY,
  erb: LanguageName.RUBY,
  rs: LanguageName.RUST,
  rdl: LanguageName.SYSTEMRDL,
  toml: LanguageName.TOML,
  sol: LanguageName.SOLIDITY,

  // jl: LanguageName.JULIA,
  // swift: LanguageName.SWIFT,
  // kt: LanguageName.KOTLIN,
  // scala: LanguageName.SCALA,
};

export const IGNORE_PATH_PATTERNS: Partial<Record<LanguageName, RegExp[]>> = {
  [LanguageName.TYPESCRIPT]: [/.*node_modules/],
  [LanguageName.JAVASCRIPT]: [/.*node_modules/],
};

export async function getParserForFile(filepath: string) {
  try {
    await initParser();
    const parser = new Parser();

    const language = await getLanguageForFile(filepath);
    if (!language) {
      return undefined;
    }

    parser.setLanguage(language);

    return parser;
  } catch (e) {
    // 診断: console.debug は DevTools の既定フィルタで隠れるため warn に引き上げ
    console.warn("Unable to load parser for file", filepath, e);
    return undefined;
  }
}

// Loading the wasm files to create a Language object is an expensive operation and with
// sufficient number of files can result in errors, instead keep a map of language name
// to Language object
const nameToLanguage = new Map<string, Language>();

/*
 * web-tree-sitter 自身の起動時 wasm（web-tree-sitter.wasm）の絶対パスを返す。
 * 引数なし Parser.init() は emscripten の自動解決に依存するが、esbuild でバンドルされた
 * CJS 拡張ホストではその解決が破綻し wasm 未発見等で全ファイルの抽出が無言失敗する
 * （core の node テストはモジュール隣接で勝手に見つかるため成功し、拡張ホストだけが失敗していた）。
 * locateFile で絶対パスを明示する。
 */
function getWebTreeSitterRuntimeWasm(): string {
  return process.env.NODE_ENV === "test"
    ? path.join(
        process.cwd(),
        "node_modules",
        "web-tree-sitter",
        "web-tree-sitter.wasm",
      )
    : path.join(__dirname, "web-tree-sitter.wasm");
}

async function initParser(): Promise<void> {
  await Parser.init({
    locateFile: () => getWebTreeSitterRuntimeWasm(),
  });
}

export async function getLanguageForFile(
  filepath: string,
): Promise<Language | undefined> {
  try {
    await initParser();
    const extension = getUriFileExtension(filepath);

    const languageName = supportedLanguages[extension];
    if (languageName === undefined) {
      return undefined;
    }
    let language = nameToLanguage.get(languageName);

    if (!language) {
      language = await loadLanguageForFileExt(extension);
      nameToLanguage.set(languageName, language);
    }
    return language;
  } catch (e) {
    // 診断: wasm ロード失敗は無言だと気が付けない（空シンボルになる）。
    // console.debug は DevTools 既定フィルタで隠れるため warn に引き上げる。
    console.warn("Unable to load language for file", filepath, e);
    return undefined;
  }
}

export const getFullLanguageName = (
  filepath: string,
): LanguageName | undefined => {
  const extension = getUriFileExtension(filepath);
  return supportedLanguages[extension];
};

export async function getQueryForFile(
  filepath: string,
  queryPath: string,
): Promise<Query | undefined> {
  const language = await getLanguageForFile(filepath);
  if (!language) {
    return undefined;
  }

  const sourcePath = path.join(
    process.env.NODE_ENV === "test" ? process.cwd() : __dirname,
    "..",
    ...(process.env.NODE_ENV === "test"
      ? ["extensions", "vscode", "tree-sitter"]
      : ["tree-sitter"]),
    queryPath,
  );
  if (!fs.existsSync(sourcePath)) {
    return undefined;
  }
  const querySource = fs.readFileSync(sourcePath).toString();

  const query = new Query(language, querySource);
  return query;
}

async function loadLanguageForFileExt(
  fileExtension: string,
): Promise<Language> {
  const wasmPath = path.join(
    process.env.NODE_ENV === "test" ? process.cwd() : __dirname,
    ...(process.env.NODE_ENV === "test"
      ? ["node_modules", "@s-h-a-d-o-w", "tree-sitter-wasms", "out"]
      : ["tree-sitter-wasms"]),
    `tree-sitter-${supportedLanguages[fileExtension]}.wasm`,
  );
  return Language.load(wasmPath);
}

// See https://tree-sitter.github.io/tree-sitter/using-parsers
const GET_SYMBOLS_FOR_NODE_TYPES: SyntaxNode["type"][] = [
  "class_declaration",
  "class_definition",
  "function", // JS: function expression (const name = function() {})
  "function_item", // function name = first "identifier" child
  "function_declaration", // JS/TS/Lua/Go 等のトップレベル関数（旧リスト欠落、上流準拠で復活）
  "function_definition",
  "generator_function",
  "generator_function_declaration",
  "method_declaration",
  "method_definition",
  "lexical_declaration", // export const foo = () => {} 等（子に arrow_function を持つ）
  // property_identifier
  // field_declaration
  // "arrow_function",
];

export async function getSymbolsForFile(
  filepath: string,
  contents: string,
): Promise<SymbolWithRange[] | undefined> {
  const parser = await getParserForFile(filepath);
  if (!parser) {
    return;
  }

  let tree: Tree | null;
  try {
    tree = parser.parse(contents);
  } catch (_e) {
    console.log(`Error parsing file: ${filepath}`);
    return;
  }
  // web-tree-sitter 0.27 returns `null` instead of throwing on parse failure.
  if (!tree) {
    console.log(`Error parsing file: ${filepath}`);
    return;
  }
  // console.log(`file: ${filepath}`);

  // Function to recursively find all named nodes (classes and functions)
  const symbols: SymbolWithRange[] = [];
  function findNamedNodesRecursive(node: SyntaxNode) {
    // console.log(`node: ${node.type}, ${node.text}`);
    if (GET_SYMBOLS_FOR_NODE_TYPES.includes(node.type)) {
      // console.log(`parent: ${node.type}, ${node.text.substring(0, 200)}`);
      // node.children.forEach((child) => {
      //   console.log(`child: ${child.type}, ${child.text}`);
      // });

      // Empirically, the actual name is the last identifier in the node
      // Especially with languages where return type is declared before the name
      // TODO use findLast in newer version of node target
      let identifier: SyntaxNode | undefined = undefined;

      // lexical_declaration には identifier 子がなく、矢印関数への variable_declarator の
      // name が識別子。矢印関数を含まない宣言（const x = 1）は対象外としてスキップする。
      if (node.type === "lexical_declaration") {
        for (let i = node.children.length - 1; i >= 0; i--) {
          const child = node.children[i];
          if (child.type !== "variable_declarator") {
            continue;
          }
          const hasArrowFunction = child.children.some(
            (c) => c.type === "arrow_function",
          );
          if (!hasArrowFunction) {
            continue;
          }
          identifier = child.children.find(
            (c) =>
              c.type === "identifier" ||
              c.type === "type_identifier" ||
              c.type === "property_identifier",
          );
          if (identifier) {
            break;
          }
        }
      } else {
        for (let i = node.children.length - 1; i >= 0; i--) {
          // TS/TSX 文法ではクラス名の child は type_identifier（JS 文法の identifier と別物）。
          // 戻り値の型注釈などは class_declaration/function_declaration の直接子にはならない
          // ため、直接子の走査では type_identifier を含めても名前誤取得は起きない。
          if (
            node.children[i].type === "identifier" ||
            node.children[i].type === "type_identifier" ||
            node.children[i].type === "property_identifier"
          ) {
            identifier = node.children[i];
            break;
          }
        }
      }

      if (identifier?.text !== undefined && identifier.text !== "") {
        symbols.push({
          filepath,
          type: node.type,
          name: identifier.text,
          range: {
            start: {
              character: node.startPosition.column,
              line: node.startPosition.row,
            },
            end: {
              character: node.endPosition.column + 1,
              line: node.endPosition.row + 1,
            },
          },
          content: node.text,
        });
      }
    }
    node.children.forEach(findNamedNodesRecursive);
  }
  findNamedNodesRecursive(tree.rootNode);
  return symbols;
}

export async function getSymbolsForManyFiles(
  uris: string[],
  ide: IDE,
): Promise<FileSymbolMap> {
  const filesAndSymbols = await Promise.all(
    uris.map(async (uri): Promise<[string, SymbolWithRange[]]> => {
      const contents = await ide.readFile(uri);
      let symbols = undefined;
      try {
        symbols = await getSymbolsForFile(uri, contents);
      } catch (e) {
        console.error(`Failed to get symbols for ${uri}:`, e);
      }
      return [uri, symbols ?? []];
    }),
  );
  return Object.fromEntries(filesAndSymbols);
}
