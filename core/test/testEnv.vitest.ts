// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
// File name: testEnv.vitest.ts
// © 2026 Schwarzemona All rights reserved.
describe("Test environment", () => {
  test("should have CONTINUE_GLOBAL_DIR env var set to .continue-test", () => {
    expect(process.env.CONTINUE_GLOBAL_DIR).toBeDefined();
    expect(process.env.CONTINUE_GLOBAL_DIR)?.toMatch(/\.continue-test$/);
  });
});
