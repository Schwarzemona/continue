// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ModelProvider } from "../types.js";
import { OsLlms } from "./os.js";

export const Ollama: ModelProvider = {
  models: OsLlms,
  id: "ollama",
  displayName: "Ollama",
};
