// File name: tts.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import { describe, expect, it } from "vitest";

import { sanitizeMessageForTTS } from "./tts";

describe("sanitizeMessageForTTS", () => {
  it("completion 内のチャンク毎のロールマーカーを除去する", () => {
    // _formatChatMessage が生成する形の completion
    const completion =
      "<assistant>\nHello\n\n<assistant>\n world\n\n<assistant>\n!\n\n";
    expect(sanitizeMessageForTTS(completion)).toBe("Hello world !");
  });

  it("thinking など他ロールのマーカーも除去する", () => {
    const text = "<thinking>\nreasoning\n\n<assistant>\nanswer";
    expect(sanitizeMessageForTTS(text)).toBe("reasoning answer");
  });

  it("クローズタグ付きマーカーも除去する", () => {
    const text = "<assistant>\ntext</assistant>";
    expect(sanitizeMessageForTTS(text)).toBe("text");
  });

  it("通常のテキスト・記号除去・コードブロック除去の挙動を維持する", () => {
    expect(
      sanitizeMessageForTTS('plain text with "quotes" and `backticks`'),
    ).toBe("plain text with quotes and backticks");
    expect(sanitizeMessageForTTS("before ```\ncode block\n``` after")).toBe(
      "before after",
    );
  });
});
