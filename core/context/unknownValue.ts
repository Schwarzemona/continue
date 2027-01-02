// File name: unknownValue.ts
// © 2026 Schwarzemona All rights reserved.
/**
 * 外部境界（設定 params、外部 API 応答、JSON）から来る `unknown` 値を
 * 型付きの値へ絞り込むための小さな型ガード群。
 * `any` のまま下流へ流さず、境界で検証してから使う。
 */

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** レコードでなければ空レコードとして扱う（設定 params の正規化用）。 */
export function asRecord(value: unknown): Record<string, unknown> {
  return isRecord(value) ? value : {};
}

export function stringValue(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export function numberValue(value: unknown): number | undefined {
  return typeof value === "number" && !Number.isNaN(value) ? value : undefined;
}

export function booleanValue(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined;
}

/** 文字列値だけを残したレコードを返す。レコードでなければ undefined。 */
export function stringRecordValue(
  value: unknown,
): Record<string, string> | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const result: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry === "string") {
      result[key] = entry;
    }
  }
  return result;
}

/**
 * `FetchFunction`（index.d.ts）の戻り値は `Promise<any>` のため、
 * 実際に使う応答の形だけをここで検証・正規化して型を付け直す。
 * 実 fetch は全フィールドを持つが、欠けた場合は status から ok を導くなど
 * 可能な範囲で補い、json/text は呼ばれた時点で存在を検証する。
 * json/text は元の応答オブジェクトをレシーバにして呼ぶ
 * （実 Response のメソッドは unbound 呼び出しで例外になるため）。
 */
export interface FetchResponseLike {
  ok: boolean;
  status: number;
  statusText: string;
  json: () => Promise<unknown>;
  text: () => Promise<string>;
}

export function asFetchResponse(value: unknown): FetchResponseLike {
  if (!isRecord(value)) {
    throw new Error("fetch の応答が想定した形ではありません");
  }
  const status = numberValue(value.status);
  const ok =
    typeof value.ok === "boolean"
      ? value.ok
      : status === undefined
        ? true
        : status >= 200 && status < 300;
  return {
    ok,
    status: status ?? (ok ? 200 : 0),
    statusText: stringValue(value.statusText) ?? "",
    json: async () => {
      const jsonFn: unknown = value.json;
      if (typeof jsonFn !== "function") {
        throw new Error("fetch の応答に json() がありません");
      }
      const result: unknown = await Reflect.apply(jsonFn, value, []);
      return result;
    },
    text: async () => {
      const textFn: unknown = value.text;
      if (typeof textFn !== "function") {
        throw new Error("fetch の応答に text() がありません");
      }
      const result: unknown = await Reflect.apply(textFn, value, []);
      if (typeof result !== "string") {
        throw new Error("fetch の応答の text() が文字列を返しませんでした");
      }
      return result;
    },
  };
}
