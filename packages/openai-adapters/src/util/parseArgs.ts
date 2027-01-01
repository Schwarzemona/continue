// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
export function safeParseArgs(
  args: string | undefined,
  errorId?: string,
): Record<string, unknown> {
  try {
    return JSON.parse(args?.trim() || "{}") as Record<string, unknown>;
  } catch (e) {
    const identifier = errorId ? `Call: ${errorId}\nArgs:${args}\n` : "";
    console.error(
      `Failed to parse tool call arguments\n${identifier}Error:`,
      e,
    );
    return {};
  }
}
