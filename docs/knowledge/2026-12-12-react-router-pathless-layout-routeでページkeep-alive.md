---
copyright: © 2026 Schwarzemona All rights reserved.
---

# React Router pathless layout routeでページkeep-alive

## 概要

React Router v6のpathless layout route(`path`プロパティなし、`element`のみ)を使うと、
子ルート間の遷移でlayout route自身のコンポーネントインスタンスが維持される。
これにより、SPA内の特定ページ間(例: / と /config)の切り替えで
unmount/mountを発生させずにCSSクラストグルだけで即時表示切替が可能。

## 実装パターン

```tsx
// App.tsx ルート定義
{
  element: <ChatConfigKeepAlive />, // pathless: URLに寄与しない
  children: [
    { index: true, element: null },   // "/" に一致
    { path: "config", element: null }, // "/config" に一致
  ],
}
```

```tsx
// ChatConfigKeepAlive.tsx
function ChatConfigKeepAlive() {
  const location = useLocation();
  const isConfig = location.pathname === "/config";
  return (
    <div className="flex min-h-0 flex-col overflow-hidden">
      <div
        className={`flex min-h-0 flex-1 flex-col ${isConfig ? "hidden" : ""}`}
      >
        <Chat />
      </div>
      <div
        className={`min-h-0 flex-1 overflow-hidden ${isConfig ? "" : "hidden"}`}
      >
        <ConfigPage />
      </div>
    </div>
  );
}
```

## 注意点

- `hidden`(display:none)でもReactのmount状態・DOM・effectは維持される
- 仮想化コンポーネント(react-virtual)はdisplay:none時にscrollElementの寸法が0になるが、
  `isVisible`ガードでレンダリングをスキップすれば問題ない
- 常にマウントされるページの`useWebviewListener`は他ページのリスナーと競合しうる。
  `location.pathname`でガードして自ページがアクティブでないときはno-opにすること
- 単一ラッパーdivで囲むこと。fragmentで複数のdivを返すと
  上位のGrid/Flexのitemが想定外に増えレイアウトが崩れる
