# React 19 型変更と TypeScript の null 絞り込みの知識

テーマ「coreとguiのパッケージ更新型エラー修正」第2・3波で実測した事実の集約。

## React 19 / @types/react 19.3

- グローバル `JSX` 名前空間は廃止。`import type { JSX } from "react"`（= `React.JSX`）を使用する。
- ref コールバックの戻り値制約: `void` または cleanup 関数のいずれか。
- `useRef<T>(null)` は `RefObject<T | null>` を返す。この `| null` の伝播が第2波のエラー主因（props への受け渡し箇所で widening またはガードが必要）。
- `cloneElement` の props 型が厳密化。

## parse() null と絞り込みの落とし穴

- 後に再代入される `let` 変数の narrowing はクロージャ内で失われ、宣言型（`Tree | null`）へ戻る。
- 安全な様式: 「`parser.parse()` の結果を const で受けて null 判定 → narrowing 済みの値を別の const/let に代入し直す」形で guard を置く（`deterministicApplyLazyEdit` は `parsedNewTree` 経由へ変更して解消）。
- `any` 由来で隠蔽されていた null 可能性は、実型導入後に新規エラーとして顕在化する（第2波 gui 8件、第3波 core 12件）。

## 関連する解消事例

- `useElementSize` / `searchWithinContainer` の引数型不一致は、両関数とも内部で `ref.current` の null チェックを行っていたため、引数型の widening で解決した。
