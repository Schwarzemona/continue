// File name: errors.ts
// © 2026 Schwarzemona All rights reserved.
/**
 * catch 句で受け取った unknown をログ・エラーメッセージへ載せるために文字列化する。
 *
 * Error は message、string はそのまま、それ以外は String() の表現を用いる。
 * restrict-template-expressions は unknown の暗黙文字列化を許可しないため、
 * テンプレートリテラルへ載せる前に本ヘルパーを通す。
 *
 * core の util/errors.ts と同じ実装だが、拡張は core をバイナリとして消費するため
 * 本パッケージに置く。
 */
export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === "string") {
    return error;
  }
  return String(error);
}
