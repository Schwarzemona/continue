// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { fileURLToPath } from "node:url";
import path from "path";

import type { SlashCommand } from "../../../index.js";
import { shareSession } from "../../../util/historyUtils.js";

const ShareSlashCommand: SlashCommand = {
  name: "share",
  description: "Export the current chat session to markdown",
  async *run({ ide, history, params }) {
    const outputDir: unknown = params?.outputDir;
    const fileUrl = await shareSession(
      ide,
      history,
      typeof outputDir === "string" ? outputDir : undefined,
    );
    const filePath = fileURLToPath(fileUrl);
    // output path is the parent directory of the filePath
    const outPath = path.dirname(filePath);
    yield `The session transcript has been saved to a markdown file at \`${outPath}\`.`;
  },
};

export default ShareSlashCommand;
