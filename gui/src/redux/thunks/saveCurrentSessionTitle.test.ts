// File name: saveCurrentSessionTitle.test.ts
// © 2026 Schwarzemona All rights reserved.
import type { ModelDescription, Session } from "core";
import { NEW_SESSION_TITLE } from "core/util/constants";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMockStore, getEmptyRootState } from "../../util/test/mockStore";
import type { RootState } from "../store";
import { saveCurrentSession } from "./session";

const SESSION_ID = "title-session";

const chatModel: ModelDescription = {
  title: "Claude Sonnet",
  model: "claude-3-5-sonnet-20241022",
  provider: "anthropic",
  underlyingProviderName: "anthropic",
};

function createStore(options?: { savedWorkspaceDirectory?: string }) {
  const state = getEmptyRootState();
  state.session.id = SESSION_ID;
  state.session.title = NEW_SESSION_TITLE;
  state.session.history = [
    {
      message: { id: "u1", role: "user", content: "最初のユーザー発話" },
      contextItems: [],
    },
    {
      message: { id: "a1", role: "assistant", content: "応答です" },
      contextItems: [],
    },
  ] as any;
  if (
    options?.savedWorkspaceDirectory !== undefined &&
    options.savedWorkspaceDirectory !== ""
  ) {
    state.session.allSessionMetadata = [
      {
        sessionId: SESSION_ID,
        title: "既存タイトル",
        dateCreated: new Date().toISOString(),
        workspaceDirectory: options.savedWorkspaceDirectory,
      },
    ];
  }
  (state.config.config.selectedModelByRole as any).chat = chatModel;
  (state.config.config.modelsByRole as any).chat = [chatModel];
  return createMockStore(state);
}

beforeEach(() => vi.clearAllMocks());

describe("saveCurrentSession title handling", () => {
  it("generateTitle: false の保存では暫定タイトルを確定しない(ツールループ中の圧縮前保存の回帰)", async () => {
    const store = createStore();
    const saveHandler = vi.fn(async (_session: Session) => undefined);
    store.mockIdeMessenger.responseHandlers["history/save"] = saveHandler;

    await store.dispatch(
      saveCurrentSession({
        openNewSession: false,
        generateTitle: false,
      }) as any,
    );

    expect(saveHandler).toHaveBeenCalledTimes(1);
    const saved = saveHandler.mock.calls[0][0];
    // 旧実装は最初のユーザー発話でフォールバック確定させていた
    expect(saved.title).toBe(NEW_SESSION_TITLE);
    expect((store.getState() as RootState).session.title).toBe(
      NEW_SESSION_TITLE,
    );
  });

  it("generateTitle: true の保存では最初の assistant 応答からタイトルを生成する", async () => {
    const store = createStore();
    const saveHandler = vi.fn(async (_session: Session) => undefined);
    store.mockIdeMessenger.responseHandlers["history/save"] = saveHandler;

    await store.dispatch(
      saveCurrentSession({ openNewSession: false, generateTitle: true }) as any,
    );

    expect(saveHandler).toHaveBeenCalledTimes(1);
    const saved = saveHandler.mock.calls[0][0];
    // MockIdeMessenger の chatDescriber/describe 既定値
    expect(saved.title).toBe("Session summary");
  });

  it("保存済みの workspaceDirectory はセッション開始後も書き換えない(問題8の回帰)", async () => {
    // 窓側のパスが変化している状況をシミュレート
    (window as any).workspacePaths = ["file:///new/folder"];
    const store = createStore({
      savedWorkspaceDirectory: "file:///old/folder",
    });
    const saveHandler = vi.fn(async (_session: Session) => undefined);
    store.mockIdeMessenger.responseHandlers["history/save"] = saveHandler;

    await store.dispatch(
      saveCurrentSession({
        openNewSession: false,
        generateTitle: false,
      }) as any,
    );

    expect(saveHandler).toHaveBeenCalledTimes(1);
    const saved = saveHandler.mock.calls[0][0];
    expect(saved.workspaceDirectory).toBe("file:///old/folder");
    (window as any).workspacePaths = undefined;
  });
});
