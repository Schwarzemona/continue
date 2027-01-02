# toolCallIcon は heroicons の実 export 名に限られ無効名は無表示になる

2026-12-07 実測（git ツール9種の icon 選定）。

## 事実

- `toolCallIcon` の値は GUI の `getIconByName` が `@heroicons/react/24/outline` のエクスポート名へ直接対応させる。存在しない名前でもビルドは通るが、実行時に解決できず**アイコンなし**で表示される（エラーも警告も出ない）
- fork の既存定義に存在しない名前が混ざっている例を実測で見つけた。新規ツールで同名を踏襲しない
- 検証コマンド（インストール済みディレクトリで）:

```powershell
node -e "const h=require('@heroicons/react/24/outline'); const names=Object.keys(h); ['ArchiveBoxIcon','ClipboardDocumentListIcon','ArrowUturnUpIcon','CheckCircleIcon','ExclamationTriangleIcon'].forEach(n=>console.log(n, names.includes(n))); console.log(names.filter(n=>/List|Clock|Document|Git|Repo/.test(n)).join(' '))"
```

- 当該バージョン（`@heroicons/react` 2.2.0）に存在しなかった候補名: `HistoryIcon`、`ListOrderedIcon`（`core/tools/definitions/countLines.ts` が使用。2026-12-07 時点で未修正・作業外）、`ArrowUturnUpIcon`、`LogoGithubIcon`（lucide 由来の名前を混用している例）。heroicons は汎用 UI アイコンセットで git 専用のアイコンはないため、実在する汎用名で代用する
- git ツールでの実際の差し替え: `gitCommit` の `ArrowUturnUpIcon`（不在）→ `ArchiveBoxIcon`（実在）。`gitShow` は `DocumentTextIcon`。選定時は上記コマンドで実在を確認した
