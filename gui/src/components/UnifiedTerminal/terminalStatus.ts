// File name: terminalStatus.ts
// © 2026 Schwarzemona All rights reserved.
// core の runTerminalCommand / run_background_command が返す status 文言の分流条件。
// UnifiedTerminal と ToolCallDiv/RunTerminalCommand で共有する。
export const TERMINAL_FAILED_STATUS = /失敗|タイムアウト|停止/;
export const TERMINAL_BACKGROUND_STATUS = "バックグラウンド";
