// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { Tree } from "web-tree-sitter";
import type { Range } from "../../..";

export interface TypeSpanAndSourceFile {
  typeSpan: string;
  sourceFile: string;
}

export interface TypeSpanAndSourceFileAndAst extends TypeSpanAndSourceFile {
  ast: Tree;
}

export interface HoleContext {
  fullHoverResult: string;
  functionName: string;
  functionTypeSpan: string;
  returnTypeIsAny: boolean;
  range: Range;
  source: string;
}

export type RelevantTypes = Map<string, TypeSpanAndSourceFileAndAst>;
export type RelevantHeaders = Set<TypeSpanAndSourceFile>;

export type Filepath = string;
export type RelevantType = string;
export type RelevantHeader = string;

export interface StaticContext {
  holeType: string;
  relevantTypes: Map<Filepath, RelevantType[]>;
  relevantHeaders: Map<Filepath, RelevantHeader[]>;
}
