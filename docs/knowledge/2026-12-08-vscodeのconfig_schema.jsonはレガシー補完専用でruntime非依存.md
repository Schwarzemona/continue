---
name: vscodeのconfig_schema.jsonはレガシー補完専用でruntime非依存
copyright: © 2026 Schwarzemona All rights reserved.
---

# vscodeのconfig_schema.jsonはレガシー補完専用でruntime非依存

`extensions/vscode/config_schema.json` は VS Code 設定（`settings.json` の `continue.*`）とレガシー `config.json` の IntelliSense 用 JSON スキーマであり、**実行時のモデル解決には一切関与しない**。provider enum を縮小しても実際の読み込み可否は core の `LLMClasses` 基準で決まるため、schema から削除したプロバイダは legacy 設定でも core 側で失敗する（schema と runtime は独立）。

## 編集上の注意

- provider enum と `markdownEnumDescriptions` は**並列配列**で、順序を揃えて同時編集しないと補完の説明がずれる。
- `allOf` の `if/then` に provider 別の model 候補ブロックが多数あり、プロバイダ廃止時は該当 `if/then` ごと削除する（残しても害はないが dead になる）。
- `tabAutocompleteModel` の `default` は schema に埋め込まれる既定値。core の onboarding 既定（`core/config/onboarding.ts` の `LOCAL_ONBOARDING_FIM_MODEL = "qwen2.5-coder-1.5b-instruct"`）と provider/model 表記を揃える。

## 検証

巨大 JSON の妥当性は PowerShell の `ConvertFrom-Json` より node で確認するのが速い:

```powershell
node -e "try{JSON.parse(require('fs').readFileSync('config_schema.json','utf8'));console.log('OK')}catch(e){console.log(e.message)}"
```

IDE バッファとディスクの保存タイミングがずれていると node（ディスク基準）と read/grep ツール（バッファ基準）で結果が食い違う。保存を待ってから検証する。
