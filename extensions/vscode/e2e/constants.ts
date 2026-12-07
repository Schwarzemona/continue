// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
// 単位は ms。mocha の timeout() へそのまま渡す値であり、秒へ掛け直す必要はない
const BASELINE = 15_000;

export const DEFAULT_TIMEOUT = {
  XS: BASELINE * 0.2,
  SM: BASELINE * 0.5,
  MD: BASELINE,
  XL: BASELINE * 5,
  XXL: BASELINE * 7,
  XXLP: BASELINE * 8,
  // For tests that wait for a cold-started Continue extension on CI
  XXXL: BASELINE * 16,
  // Outer bound for autocomplete re-trigger loops above
  XXXXL: BASELINE * 20,
};
