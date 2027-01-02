---
name: globalContext-jsonはグローバルディレクトリ直下に置き旧index配置から一度だけ移行する
copyright: © 2027 Schwarzemona All rights reserved.
---

# 116. globalContext.json はグローバルディレクトリ直下に置き旧 index 配置から一度だけ移行する

## 状態

受理済み

## 背景

`globalContext.json` は索引データではないにもかかわらず、これまで `~/.continue/index/` 配下に置かれており、`index/` を消すと設定状態まで失う不整合があった。配置を `~/.continue/` 直下へ変更したいが、既存ユーザーのファイル（モデル選択・sharedConfig・MCP OAuth トークン等を含む）を失わない互換維持策が必要であった。

## 決定

- `core/util/paths.ts` の `getGlobalContextFilePath()` が返すパスを `~/.continue/globalContext.json`（グローバル直下）へ変更する。
- 同関数内で「新場所のファイルが存在せず、旧 `~/.continue/index/globalContext.json` が存在する」場合に限り、`renameSync` による一度きりの自動移行を行う。失敗時は `console.warn` して処理を続行する。
- パスを直接ハードコードしていた `extensions/vscode/e2e/TestUtils.ts` も新場所に追随させる。
- 上書き防止のため、新場所にファイルがある場合は旧ファイルを移動しない。

## 影響

- プラス: 索引クリア（`index/` 削除）でユーザー設定状態が失われなくなる。パス定義が1箇所のみのため、今後の移動コストも小さい。既存ユーザーは移行作業なしで自動的に新場所へ移行する。
- マイナス: 初回読み取り時に existsSync 2 件のオーバーヘッドが毎回発生する（軽量）。移行後は旧場所に残った `index/globalContext.json`（移行されなかったケース）の掃除は行われない。JetBrains など本リポジトリ外のコンポーネントが旧パスを前提としている場合、追従が必要。
