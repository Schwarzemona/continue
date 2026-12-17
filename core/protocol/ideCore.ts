// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ToCoreFromIdeOrWebviewProtocol } from "./core.js";
import type { ToIdeFromWebviewOrCoreProtocol } from "./ide.js";

export type ToIdeFromCoreProtocol = ToIdeFromWebviewOrCoreProtocol;
export type ToCoreFromIdeProtocol = ToCoreFromIdeOrWebviewProtocol;
