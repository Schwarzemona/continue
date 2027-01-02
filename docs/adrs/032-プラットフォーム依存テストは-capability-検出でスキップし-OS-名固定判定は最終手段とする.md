---
copyright: © 2026 Schwarzemona All rights reserved.
---

# ADR 032: プラットフォーム依存テストは capability 検出でスキップし、OS 名固定判定は最終手段とする

## 状態

受理済み（2026-12-02）。

## 背景

core のテストに Windows 実行時にだけ失敗する問題が3件あった（walkDir の symlink EPERM、POSIX `file://` URI 前提の resolveWorkingDirectory、workspaceDir URI を `path.join` する RootPathContextService fixture）。うち fixture の1つは実バグ（不正パス生成）であり修正で解消できたが、残り2つは「環境に能力がないだけで、コードは正しい」ケースだった。

スキップ方式には (1) `process.platform === "win32"` Fixed OS 判定、(2) 実行時の capability 検出、がある。Windows でも開発者モード有効環境では symlink が作れるため、(1) は実行可能な環境でテストを不必要に除外し、CI の ubuntu/mac では挙動が変わらない。

## 決定

1. **能力の有無で結果が変わるテスト**（symlink 作成など OS 権限依存）は、一時ディレクトリで実際の操作を試み、失敗時のみスキップする capability 検出を優先する（例: `walkDir.test.ts` の `canCreateSymlinks()` → `it`/`it.skip` 選択）
2. **アサーション自体がその OS のパスセマンティクスを前提とするテスト**（`fileURLToPath` で `/home/...` を期待する等）は、capability ではなく `it.runIf(process.platform !== "win32")`（vitest）で OS 限定スキップする
3. 不正パス生成など**プラットフォーム非依存に修正できるものはスキップせず修正する**（`localPathOrUriToPath()` 変換）。スキップは「コードが正しい」ケースのみに限定

## 影響

- プラス: 開発者モード有効の Windows や特権環境では symlink テストが実行され、カバレッジが減らない。CI（ubuntu）は従来どおり全実行で無変化
- プラス: スキップ理由が環境の状態と一致するため、権限設定変更時に自動で復活する
- マイナス: capability 検出はテストファイル import 時に_fs を触る（一時ディレクトリの作成/削除）。検出自体が失敗する環境ではスキップに倒れる設計のため、失敗の可視化はできない
- マイナス: OS 限定スキップ（決定2）は置き換え済みの方針（決定1）より簡略的だが、アサーションの意味論が OS に依存するため許容する
