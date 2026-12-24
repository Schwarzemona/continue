// File name: testEnv.vitest.ts
// © 2026 Schwarzemona All rights reserved.
describe("Test environment", () => {
  test("should have CONTINUE_GLOBAL_DIR env var set to .continue-test", () => {
    expect(process.env.CONTINUE_GLOBAL_DIR).toBeDefined();
    // Per-worker isolated dir: <...>/.continue-test/<poolId>
    expect(process.env.CONTINUE_GLOBAL_DIR).toMatch(
      /[\\/]\.continue-test[\\/][^\\/]+$/,
    );
  });
});
