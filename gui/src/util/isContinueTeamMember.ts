// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
/**
 * Utility to check if a user is a Continue team member
 */
export function isContinueTeamMember(email?: string): boolean {
  if (email === undefined || email === "") return false;
  return email.includes("@continue.dev");
}
