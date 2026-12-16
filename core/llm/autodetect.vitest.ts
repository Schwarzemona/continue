// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { expect, test } from "vitest";
import { autodetectTemplateType } from "./autodetect";

test("autodetectTemplateType returns undefined for models that don't need templates", () => {
  for (const model of [
    "gpt-4",
    "gpt-3.5-turbo",
    "GPT-4",
    "gpt-4-turbo-preview",
    "gemini-pro",
    "o3-mini",
    "o4",
    "gpt-llama",
  ]) {
    expect(autodetectTemplateType(model)).toBe(undefined);
  }
});

test("autodetectTemplateType returns 'chatml' for all other models (templates are unified to ChatML in this fork)", () => {
  for (const model of [
    "llama3",
    "llama-3:70b",
    "LLAMA3",
    "llama2",
    "codellama-70b",
    "llava-v1.6",
    "tinyllama",
    "xwin-coder",
    "dolphin-2.1",
    "gemma-7b",
    "microsoft-phi2",
    "phind-codellama",
    "zephyr-7b",
    "alpaca",
    "wizardlm",
    "mistral-7b-instruct-v0.1",
    "deepseek-coder",
    "hermes-2-pro",
    "openchat",
    "neural-chat",
    "granite-code",
    "unknown-model",
    "",
  ]) {
    expect(autodetectTemplateType(model)).toBe("chatml");
  }
});

test("autodetectTemplateType returns 'none' for models sent through APIs that handle formatting", () => {
  // Claude: Messages API
  for (const model of [
    "claude",
    "Claude",
    "CLAUDE",
    "claude-3-opus-20240229",
    "claude-sonnet-4-20250514",
  ]) {
    expect(autodetectTemplateType(model)).toBe("none");
  }
});

test("autodetectTemplateType ignores model families that are no longer distinguished", () => {
  // 旧実装で個別のテンプレート名を返していたモデルも、ChatML に統一される
  for (const model of [
    "alpaca",
    "Wizard",
    "Mixtral",
    "DeepSeek",
    "Ninja",
    "intel-neural-chat",
    "granite2:8b",
  ]) {
    expect(autodetectTemplateType(model)).toBe("chatml");
  }
});

test("autodetectTemplateType keeps precedence between the three classes", () => {
  // どのモデルも undefined > none > chatml の順で分類される
  expect(autodetectTemplateType("gpt-llama")).toBe(undefined);
  expect(autodetectTemplateType("gpt-4-claude")).toBe(undefined);
  expect(autodetectTemplateType("claude-sonnet-4")).toBe("none");
});
