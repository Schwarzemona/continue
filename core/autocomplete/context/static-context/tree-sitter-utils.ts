// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import * as fs from "fs/promises";
// web-tree-sitter 0.27 exports named members, renames `SyntaxNode` to `Node`, and
// exposes the parser's language through the `language` property.
import type {
  Parser,
  QueryMatch,
  Node as SyntaxNode,
  Tree,
} from "web-tree-sitter";
import { getFullLanguageName, getQueryForFile } from "../../../util/treeSitter";
import { getAst } from "../../util/ast";

export interface TypeDeclarationResult {
  name: string;
  fullText: string;
  startLine: number;
  startColumn: number;
  endLine: number;
  endColumn: number;
  kind: string;
}

export function findEnclosingTypeDeclaration(
  sourceCode: string,
  cursorLine: number,
  cursorColumn: number,
  ast: Tree,
): TypeDeclarationResult | null {
  const point = { row: cursorLine, column: cursorColumn };
  let node = ast.rootNode.descendantForPosition(point);

  while (
    node &&
    ![
      "type_alias_declaration",
      "interface_declaration",
      "enum_declaration",
    ].includes(node.type)
  ) {
    if (!node.parent) return null;
    node = node.parent;
  }

  if (!node) return null;

  const nameNode = node.childForFieldName("name");
  const name = nameNode?.text ?? "<anonymous>";
  const fullText = sourceCode.slice(node.startIndex, node.endIndex);

  return {
    name,
    fullText,
    startLine: node.startPosition.row,
    startColumn: node.startPosition.column,
    endLine: node.endPosition.row,
    endColumn: node.endPosition.column,
    kind: node.type,
  };
}

export async function extractTopLevelDecls(
  currentFile: string,
  givenParser?: Parser,
) {
  const ast = await getAst(currentFile, await fs.readFile(currentFile, "utf8"));
  if (!ast) {
    throw new Error(`ファイル ${currentFile} の AST 取得に失敗しました`);
  }
  let language;
  if (givenParser) {
    language = givenParser.language?.name;
  } else {
    language = getFullLanguageName(currentFile);
  }

  const query = await getQueryForFile(
    currentFile,
    `static-context-queries/relevant-headers-queries/${language}-get-toplevel-headers.scm`,
  );
  if (!query) {
    throw new Error(
      `ファイル ${currentFile} および言語 ${language} のクエリを取得できませんでした`,
    );
  }
  return query.matches(ast.rootNode);
}

export async function extractTopLevelDeclsWithFormatting(
  currentFile: string,
  givenParser?: Parser,
) {
  const ast = await getAst(currentFile, await fs.readFile(currentFile, "utf8"));
  if (!ast) {
    throw new Error(`ファイル ${currentFile} の AST 取得に失敗しました`);
  }
  let language;
  if (givenParser) {
    language = givenParser.language?.name;
  } else {
    language = getFullLanguageName(currentFile);
  }

  const query = await getQueryForFile(
    currentFile,
    `static-context-queries/relevant-headers-queries/${language}-get-toplevel-headers.scm`,
  );
  if (!query) {
    throw new Error(
      `ファイル ${currentFile} および言語 ${language} のクエリを取得できませんでした`,
    );
  }
  const matches = query.matches(ast.rootNode);

  const results = [];

  for (const match of matches) {
    const item: {
      declaration: string;
      nodeType: string;
      name: string;
      declaredType: string;
      returnType?: string;
    } = {
      declaration: "",
      nodeType: "",
      name: "",
      declaredType: "",
    };

    for (const { name, node } of match.captures) {
      if (name === "top.var.decl") {
        item.nodeType = "variable";
        item.declaration = node.text;

        // Attempt to get the declared type (e.g., const x: string = ...)
        const typeNode = node.descendantsOfType("type_annotation").at(0);
        if (typeNode !== undefined) {
          item.declaredType = typeNode.text.replace(/^:\s*/, "");
        }
      } else if (name === "top.var.name" || name === "top.fn.name") {
        item.name = node.text;
      } else if (name === "top.fn.decl") {
        item.nodeType = "function";
        item.declaration = node.text;

        // Get the return type (e.g., function foo(): string)
        const returnTypeNode = node.childForFieldName("return_type");
        if (returnTypeNode) {
          item.returnType = returnTypeNode.text.replace(/^:\s*/, "");
        }

        // Get declaredType if needed (TypeScript style)
        const nameNode = node.childForFieldName("name");
        if (nameNode && nameNode.nextSibling?.type === "type_annotation") {
          item.declaredType = nameNode.nextSibling.text.replace(/^:\s*/, "");
        }
      }
    }

    if (item.name && item.declaration) {
      results.push(item);
    }
  }

  return results;
}

export function extractFunctionTypeFromDecl(match: QueryMatch): string {
  let paramsNode: SyntaxNode | undefined = undefined;
  let returnNode: SyntaxNode | undefined = undefined;

  for (const capture of match.captures) {
    if (capture.name === "top.fn.param.type") {
      paramsNode = capture.node;
    } else if (capture.name === "top.fn.type") {
      returnNode = capture.node;
    }
  }

  if (!paramsNode) {
    console.error(
      `extractFunctionTypeFromDecl: paramsNode ${paramsNode} not found`,
    );
    throw new Error(
      `extractFunctionTypeFromDecl: paramsNode ${paramsNode} が見つかりませんでした`,
    );
  }

  if (!returnNode) {
    console.error(
      `extractFunctionTypeFromDecl: returnNode ${returnNode} not found`,
    );
    throw new Error(
      `extractFunctionTypeFromDecl: returnNode ${returnNode} が見つかりませんでした`,
    );
  }

  return `(${paramsNode.text}) => ${returnNode.text}`;
}

export function unwrapToBaseType(node: SyntaxNode): SyntaxNode {
  if (
    [
      "function_type",
      "tuple_type",
      "type_identifier",
      "predefined_type",
    ].includes(node.type)
  ) {
    return node;
  }

  for (const child of node.namedChildren) {
    const unwrapped = unwrapToBaseType(child);
    if (
      unwrapped !== child ||
      [
        "function_type",
        "tuple_type",
        "type_identifier",
        "predefined_type",
      ].includes(unwrapped.type)
    ) {
      return unwrapped;
    }
  }

  return node;
}
