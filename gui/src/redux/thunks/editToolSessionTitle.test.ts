// File name: editToolSessionTitle.test.ts
// © 2026 Schwarzemona All rights reserved.
import type { JSONContent } from "@tiptap/core";
import type {
  AssistantChatMessage,
  InputModifiers,
  ModelDescription,
  PromptLog,
  Session,
} from "core";
import { serializeTool } from "core/tools";
import { editFileTool } from "core/tools/definitions";
import { NEW_SESSION_TITLE } from "core/util/constants";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// 上流の toolCalls テストと同じく、外部依存のみ mock して thunk 本体は素で走らせる
vi.mock("../util/getBaseSystemMessage", () => ({
  getBaseSystemMessage: vi.fn(),
}));

vi.mock("uuid", () => ({
  v4: vi.fn(() => "mock-uuid-123"),
}));

vi.mock(
  "../../components/mainInput/TipTapEditor/utils/resolveEditorContent",
  () => ({
    resolveEditorContent: vi.fn(),
  }),
);

import { resolveEditorContent } from "../../components/mainInput/TipTapEditor/utils/resolveEditorContent";
import { releaseEditToolLock } from "../../util/clientTools/editToolQueue";
import { createMockStore, getEmptyRootState } from "../../util/test/mockStore";
import { acceptToolCall } from "../slices/sessionSlice";
import type { RootState } from "../store";
import { findToolCallById } from "../util";
import { getBaseSystemMessage } from "../util/getBaseSystemMessage";
import { streamResponseThunk } from "./streamResponse";
import { streamResponseAfterToolCall } from "./streamResponseAfterToolCall";

// 他テストファイルの import は別スイートまで取り込むため、必要な fixture は自前で持つ
const mockClaudeModel: ModelDescription = {
  title: "Claude 3.5 Sonnet",
  model: "claude-3-5-sonnet-20241022",
  provider: "anthropic",
  underlyingProviderName: "anthropic",
  completionOptions: { reasoningBudgetTokens: 2048 },
};

function getRootStateWithClaude() {
  const state = getEmptyRootState();
  return {
    ...state,
    config: {
      ...state.config,
      config: {
        ...state.config.config,
        selectedModelByRole: {
          ...state.config.config.selectedModelByRole,
          chat: mockClaudeModel,
        },
      },
    },
  };
}

const editTool = serializeTool(editFileTool);
const editToolName = editTool.function.name;

const TOOL_CALL_ID = "tool-edit-1";
const GENERATED_TITLE = "ファイルの修正";

const mockEditorState: JSONContent = {
  type: "doc",
  content: [
    {
      type: "paragraph",
      content: [{ type: "text", text: "ファイルを修正してください" }],
    },
  ],
};

const mockModifiers: InputModifiers = { useCodebase: false, noContext: true };

function promptLog(): PromptLog {
  return {
    prompt: "ファイルを修正してください",
    completion: "編集が完了しました",
    modelProvider: "anthropic",
    modelTitle: "Claude 3.5 Sonnet",
  };
}

// 編集ツール呼び出しのみを含む assistant 応答(apply は GUI 側で非同期進行)
async function* editToolCallStream(): AsyncGenerator<
  AssistantChatMessage[],
  PromptLog
> {
  yield [
    {
      role: "assistant",
      content: "",
      toolCalls: [
        {
          id: TOOL_CALL_ID,
          type: "function",
          function: {
            name: editToolName,
            arguments: JSON.stringify({
              filepath: "src/target.ts",
              changes: "console.log(1);",
            }),
          },
        },
      ],
    },
  ];
  return promptLog();
}

// ツールループの終わる最終回答
async function* finalAnswerStream(): AsyncGenerator<
  AssistantChatMessage[],
  PromptLog
> {
  yield [{ role: "assistant", content: "編集が完了しました" }];
  return promptLog();
}

function setup() {
  const initialState = getRootStateWithClaude();
  initialState.session.history = [
    {
      message: { id: "1", role: "user", content: "ファイルを修正してください" },
      contextItems: [],
    },
  ];
  initialState.session.id = "session-edit-title";
  initialState.config.config.tools = [editTool];
  initialState.ui.toolSettings = {
    [editToolName]: "allowedWithoutPermission",
  };

  const store = createMockStore(initialState);
  const messenger = store.mockIdeMessenger;
  const savedSessions: Session[] = [];
  const describedTexts: string[] = [];

  messenger.responses["llm/compileChat"] = {
    compiledChatMessages: [
      { role: "user", content: "ファイルを修正してください" },
    ],
    didPrune: false,
    contextPercentage: 0.2,
  };
  messenger.responseHandlers["history/save"] = async (session) => {
    savedSessions.push(session);
    return undefined;
  };
  messenger.responseHandlers["chatDescriber/describe"] = async ({ text }) => {
    describedTexts.push(text);
    return GENERATED_TITLE;
  };

  return { store, messenger, savedSessions, describedTexts };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(resolveEditorContent).mockResolvedValue({
    selectedContextItems: [],
    selectedCode: [],
    content: "ファイルを修正してください",
    legacyCommandWithInput: undefined,
  });
  vi.mocked(getBaseSystemMessage).mockReturnValue(
    "You are a helpful assistant.",
  );
});

afterEach(() => {
  // 編集ツールの直列化ロックは apply の "closed" で解放されるが、テストでは
  // VS Code 側の apply ライフサイクルを走らせないため残留する。
  // テスト間の待ち受け防止のためにここで解放する。
  releaseEditToolLock(TOOL_CALL_ID);
});

describe("編集ツールとセッションタイトル生成", () => {
  it("編集ツールの apply 待機中(assistant 最終回答なし)はタイトルを生成しない", async () => {
    const { store, messenger, savedSessions, describedTexts } = setup();
    messenger.llmStreamChat = vi.fn().mockReturnValue(editToolCallStream());

    await store.dispatch(
      streamResponseThunk({
        editorState: mockEditorState,
        modifiers: mockModifiers,
      }) as any,
    );

    const state = store.getState() as RootState;
    expect(findToolCallById(state.session.history, TOOL_CALL_ID)?.status).toBe(
      "calling",
    );

    // apply 待機で assistant の最終回答が揃っていない段階では生成走らせない
    expect(describedTexts).toHaveLength(0);
    expect(savedSessions).toHaveLength(1);
    expect(savedSessions[0].title).toBe(NEW_SESSION_TITLE);
    expect(state.session.title).toBe(NEW_SESSION_TITLE);
  });

  it("apply 完了後の継続で assistant 最終回答からタイトルを生成する", async () => {
    const { store, messenger, savedSessions, describedTexts } = setup();
    let streamCallCount = 0;
    messenger.llmStreamChat = vi.fn().mockImplementation(() => {
      streamCallCount += 1;
      return streamCallCount === 1 ? editToolCallStream() : finalAnswerStream();
    });

    await store.dispatch(
      streamResponseThunk({
        editorState: mockEditorState,
        modifiers: mockModifiers,
      }) as any,
    );
    expect(describedTexts).toHaveLength(0);

    // handleApplyStateUpdate の "closed" 相当(acceptToolCall → 継続)を模擬する
    store.dispatch(acceptToolCall({ toolCallId: TOOL_CALL_ID }));
    await store.dispatch(
      streamResponseAfterToolCall({ toolCallId: TOOL_CALL_ID }) as any,
    );

    expect(describedTexts).toHaveLength(1);
    expect(savedSessions.at(-1)?.title).toBe(GENERATED_TITLE);
    expect((store.getState() as RootState).session.title).toBe(GENERATED_TITLE);
  });
});
