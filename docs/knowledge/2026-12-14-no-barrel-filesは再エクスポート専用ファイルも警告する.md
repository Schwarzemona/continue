---
name: no-barrel-filesは再エクスポート専用ファイルも警告する
copyright: © 2026 Schwarzemona All rights reserved.
---

# no-barrel-filesは再エクスポート専用ファイルも警告する

## 事実

- `eslint-plugin-no-barrel-files` の `no-barrel-files` は `index.ts` 専用に限定されない。
- import した変数をそのまま `export` しているファイルも barrel とみなされる。
- GUI では `gui/src/components/ui/Combobox.tsx`, `Popover.tsx`, `Listbox.tsx` も警告対象になった。

## 警告される例

```ts gui/src/components/ui/Popover.tsx
import { Popover, PopoverButton, PopoverPanel } from "@headlessui/react";

export { Popover, PopoverButton, PopoverPanel };
```

```ts gui/src/components/ui/Listbox.tsx
import { Listbox } from "@headlessui/react";

export { Listbox };
```

## 回避できる例

```ts gui/src/components/ui/Listbox.tsx
import { Listbox as HLListbox } from "@headlessui/react";

const Listbox = HLListbox;

export { Listbox };
```

## GUIでの運用

- GUI では薄い barrel と再エクスポート専用ファイルを削除した。
- `components/ui` barrel 経由の import は直接 import へ変更した。
- `no-barrel-files/no-barrel-files` は `error` で運用する。

```js gui/eslint.config.js
"no-barrel-files/no-barrel-files": "error",
```

## 注意点

- `core` と `extensions/vscode` にはこのルールは導入されていない。
- `core` の `index.ts` には registry や実装本体を兼ねるものが多い。
- 薄い barrel 削除後は、テスト内の `vi.mock()` が旧 barrel 経路を参照していないか確認する。
