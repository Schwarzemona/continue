// File name: sessionTitle.test.ts
// © 2026 Schwarzemona All rights reserved.
import type { ChatHistoryItem } from "core/index.js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_SESSION_TITLE } from "./constants/session.js";
import {
  buildSessionTitleMaterial,
  generateAndApplySessionTitle,
  isFirstAssistantResponse,
  MAX_TITLE_GENERATION_FAILURES,
  resetSessionTitleGenerationState,
} from "./sessionTitle.js";

const mockSession = vi.hoisted(() => ({
  current: {
    sessionId: "session-1",
    title: "Untitled Session",
  },
  updateTitle: vi.fn(),
}));

vi.mock("./session.js", () => ({
  getCurrentSession: () => mockSession.current,
  updateSessionTitle: (title: string) => {
    mockSession.updateTitle(title);
    mockSession.current = { ...mockSession.current, title };
  },
}));
vi.mock("core/util/chatDescriber.js", () => ({
  ChatDescriber: { describeWithBaseLlmApi: vi.fn() },
}));
vi.mock("core/util/GlobalContext.js", () => ({
  GlobalContext: class {
    getSharedConfig() {
      return {};
    }
  },
}));
vi.mock("./util/logger.js", () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const history: ChatHistoryItem[] = [
  {
    message: { role: "user", content: "タイトル生成を直して" },
    contextItems: [],
  },
];

function options(
  describeFn: () => Promise<string | undefined>,
  isDisabled: () => boolean = () => false,
) {
  return {
    history,
    assistantResponse: "直しました",
    llmApi: {} as never,
    model: { model: "test-model" } as never,
    isDisabled,
    describe: describeFn,
  };
}

describe("isFirstAssistantResponse（ヘッドレス回帰）", () => {
  it("新規セッションの初回メッセージでは true", () => {
    expect(isFirstAssistantResponse(true, false)).toBe(true);
    expect(isFirstAssistantResponse(true, undefined)).toBe(true);
  });

  it("2通目以降と resume 時は false", () => {
    expect(isFirstAssistantResponse(false, false)).toBe(false);
    expect(isFirstAssistantResponse(true, true)).toBe(false);
  });
});

describe("buildSessionTitleMaterial", () => {
  it("ユーザーの依頼とアシスタント応答の両方を含む", () => {
    const material = buildSessionTitleMaterial(history, "直しました");
    expect(material).toContain("user: タイトル生成を直して");
    expect(material).toContain("assistant: 直しました");
  });

  it("履歴に既にある応答を二重に足さない", () => {
    const withAssistant: ChatHistoryItem[] = [
      ...history,
      {
        message: { role: "assistant", content: "直しました" },
        contextItems: [],
      },
    ];
    const material = buildSessionTitleMaterial(withAssistant, "直しました");
    expect(material.match(/assistant: 直しました/g)).toHaveLength(1);
  });

  it("長い材料も切り詰めず先頭の依頼を残す", () => {
    const longHistory: ChatHistoryItem[] = [
      {
        message: { role: "user", content: `最初の依頼${"あ".repeat(5000)}` },
        contextItems: [],
      },
    ];
    const material = buildSessionTitleMaterial(longHistory, "直しました");
    expect(material.startsWith("user: 最初の依頼")).toBe(true);
    expect(material.length).toBeGreaterThan(5000);
  });
});

describe("generateAndApplySessionTitle", () => {
  beforeEach(() => {
    resetSessionTitleGenerationState();
    mockSession.current = {
      sessionId: "session-1",
      title: DEFAULT_SESSION_TITLE,
    };
    mockSession.updateTitle.mockClear();
  });

  it("生成して現在セッションへ適用する", async () => {
    const result = await generateAndApplySessionTitle(
      options(async () => "タイトル生成の修正"),
    );
    expect(result).toBe("タイトル生成の修正");
    expect(mockSession.updateTitle).toHaveBeenCalledWith("タイトル生成の修正");
  });

  it("既にタイトルがある場合は生成しない", async () => {
    mockSession.current = { sessionId: "session-1", title: "手動タイトル" };
    const describeFn = vi.fn(async () => "生成タイトル");
    const result = await generateAndApplySessionTitle(options(describeFn));
    expect(result).toBeUndefined();
    expect(describeFn).not.toHaveBeenCalled();
  });

  it("disableSessionTitles の場合は生成しない", async () => {
    const describeFn = vi.fn(async () => "生成タイトル");
    const result = await generateAndApplySessionTitle(
      options(describeFn, () => true),
    );
    expect(result).toBeUndefined();
    expect(describeFn).not.toHaveBeenCalled();
  });

  it("生成中にセッションが切り替わったら書かない", async () => {
    const result = await generateAndApplySessionTitle(
      options(async () => {
        mockSession.current = {
          sessionId: "session-2",
          title: DEFAULT_SESSION_TITLE,
        };
        return "古い生成タイトル";
      }),
    );
    expect(result).toBeUndefined();
    expect(mockSession.updateTitle).not.toHaveBeenCalled();
  });

  it("生成中に手動リネームされたら上書きしない", async () => {
    const result = await generateAndApplySessionTitle(
      options(async () => {
        mockSession.current = {
          sessionId: "session-1",
          title: "手動タイトル",
        };
        return "生成タイトル";
      }),
    );
    expect(result).toBeUndefined();
    expect(mockSession.updateTitle).not.toHaveBeenCalled();
  });

  it("生成中は二重に走らせない", async () => {
    let resolveDescribe: (title: string) => void = () => {};
    const describeFn = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          resolveDescribe = resolve;
        }),
    );
    const first = generateAndApplySessionTitle(options(describeFn));
    const second = await generateAndApplySessionTitle(options(describeFn));
    expect(second).toBeUndefined();
    expect(describeFn).toHaveBeenCalledTimes(1);
    resolveDescribe("生成タイトル");
    await expect(first).resolves.toBe("生成タイトル");
  });

  it("失敗が上限に達したら再試行しない", async () => {
    const describeFn = vi.fn(async () => undefined);
    for (let i = 0; i < MAX_TITLE_GENERATION_FAILURES; i++) {
      await generateAndApplySessionTitle(options(describeFn));
    }
    await generateAndApplySessionTitle(options(describeFn));
    expect(describeFn).toHaveBeenCalledTimes(MAX_TITLE_GENERATION_FAILURES);
  });
});
