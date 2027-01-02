// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import path from "path";

/**
 * Formats a single tool argument for display
 * @param value The argument value
 * @returns A formatted string representation of the value
 */
export function formatToolArgument(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }

  // Convert absolute paths to relative paths
  if (typeof value === "string" && path.isAbsolute(value)) {
    const workspaceRoot = process.cwd();
    const relativePath = path.relative(workspaceRoot, value);
    // Normalize path separators to forward slashes for cross-platform consistency
    return (relativePath || value).replace(/\\/g, "/");
  }

  if (typeof value === "string") {
    return value;
  }

  // Return other values as strings
  if (
    typeof value === "number" ||
    typeof value === "boolean" ||
    typeof value === "bigint"
  ) {
    return String(value);
  }
  if (typeof value === "function" || typeof value === "symbol") {
    return "";
  }
  return JSON.stringify(value);
}
