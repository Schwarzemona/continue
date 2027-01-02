// File name: searchWeb.ts
// © 2026 Schwarzemona All rights reserved.
/**
 * CLI の `SearchWeb` は core の `search_web` 定義・実装を使う。
 * 検索サーバーのURLとクエリのキー名は、GUIの「ウェブ検索」タブと共通の
 * globalContext sharedConfig（webSearchUrl / webSearchQueryParam）から読む。
 * 未設定の場合はcore実装が設定方法を含むエラーを投げる。
 */
import { searchWebTool as coreSearchWebTool } from "core/tools/definitions/searchWeb.js";
import { searchWebImpl } from "core/tools/implementations/searchWeb.js";

import { createCoreBackedTool } from "../coreBridge/coreTool.js";

import { asCoreTool, asCoreToolImpl } from "./coreBoundary.js";
import type { Tool } from "./types.js";

export const searchWebCliTool: Tool = createCoreBackedTool({
  coreTool: asCoreTool(coreSearchWebTool),
  impl: asCoreToolImpl(searchWebImpl),
  name: "SearchWeb",
  preview: (args) => {
    const query = typeof args.query === "string" ? args.query : "";
    const truncated = query.length > 50 ? `${query.slice(0, 50)}...` : query;
    return `ウェブ検索予定: "${truncated}"`;
  },
});
