// File name: nameOrder.ts
// © 2026 Schwarzemona All rights reserved.
/**
 * 名前・パスの整列順を環境非依存で固定するための比較ヘルパー。
 *
 * ファイルシステムの列挙順は環境依存（NTFS は名前の整列順、ext4 はハッシュ順など）で、
 * 同じファイル構成でも並びが変わりうる。tools 説明欄や index・context の並びが
 * ターンごとにずれるとプロンプトキャッシュが失効するため、名前の整列順へ正規化する。
 *
 * `String.prototype.localeCompare` は locale 依存で環境ごとに結果が変わるため使用しない。
 */
export function compareNormalizedNames(a: string, b: string): number {
  const lowerA = a.toLowerCase();
  const lowerB = b.toLowerCase();
  if (lowerA !== lowerB) {
    return lowerA < lowerB ? -1 : 1;
  }
  // 大文字小文字だけ異なる名前は codepoint 順で固定する
  if (a !== b) {
    return a < b ? -1 : 1;
  }
  return 0;
}
