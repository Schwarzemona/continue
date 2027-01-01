// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
export const EXTENSION_NAME = "continue";

export const NEW_SESSION_TITLE = "新しいセッション";

// 翻訳前に保存されたセッションの暫定タイトル
export const LEGACY_NEW_SESSION_TITLE = "New Session";

export function isNewSessionTitle(title: string): boolean {
  return title === NEW_SESSION_TITLE || title === LEGACY_NEW_SESSION_TITLE;
}

export const GITHUB_LINK =
  "https://github.com/continuedev/continue/issues/new/choose";
export const DISCUSSIONS_LINK =
  "https://github.com/continuedev/continue/discussions";
