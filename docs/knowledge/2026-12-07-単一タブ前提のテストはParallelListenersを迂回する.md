---
name: 単一タブ前提のテストはrenderWithProvidersのParallelListenersを迂回する
copyright: © 2026 Schwarzemona All rights reserved.
---

# 単一タブ前提のテストはrenderWithProvidersのParallelListenersを迂回する

`gui/src/util/test/render.tsx` の `renderWithProviders` は Wrapper 内で `ParallelListeners` を常にマウントする。`ParallelListeners` は起動時に `MockIdeMessenger` からの設定ロードを行い、モックセッション(`sessionId: "mock-session-id"`、`title: "Mock Session"`、`gui/src/context/MockIdeMessenger.ts`)を `loadSession` 経由で読み込む。その結果 `TabBar` の `handleSessionChange` が発火し、タブが意図せず増える。タブ枚数やセッション空を前提とするテストには `renderWithProviders` は不適で、`setupStore({ ideMessenger: new MockIdeMessenger() })` + `Provider` + コンポーネント単体の `render` を使う(参考: `gui/src/components/TabBar/TabBar.test.tsx`)。

関連する初期状態の事実:

- `sessionSlice` の `INITIAL_SESSION_STATE` は `id: uuidv4()` と `title: NEW_SESSION_TITLE` を最初から持つ。`NEW_SESSION_TITLE` は `core/util/constants` の `"New Session"` で、ローカライズされない。
- そのため `TabBar` マウント直後の `handleSessionChange` で初期タブはセッションに紐付き、表示タイトルは `tabsSlice` の `INITIAL_TABS_STATE` の "Chat 1" ではなく "New Session" になる。タイトルをアサートするテストは文字列直書きではなく `NEW_SESSION_TITLE` を import するのが安全。
- コンテナレベルの表示/非表示(`display: none`)の退行検査には jest-dom の `toBeVisible()` が使える。jsdom の `getComputedStyle` はインラインstyleとstyled-componentsのスタイルシート双方を反映する。
