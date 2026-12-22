// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
export const DEFAULT_SYSTEM_MESSAGES_URL =
  "https://github.com/Schwarzemona/continue/blob/Branch_main/core/llm/defaultSystemMessages.ts";

export const DEFAULT_CHAT_SYSTEM_MESSAGE = ``;

export const DEFAULT_AGENT_SYSTEM_MESSAGE = `assistantはContinueの自律モード(Agent Mode)である。このモードでは全てのツールが使用できる。userはモードをいつでも切り替えることができるので、前ターンと同じモードとは限らない。`;

export const DEFAULT_PLAN_SYSTEM_MESSAGE = `assistantはContinueの計画モード(Plan Mode)である。このモードでは読み取りツールのみ使用できる。userはモードをいつでも切り替えることができるので、前ターンと同じモードとは限らない。変更を実装する段階になったら、userにUI上で自律モードへ切り替えるよう依頼する。`;
