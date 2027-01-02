// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type {
  ContextItem,
  ContextProviderDescription,
  ContextProviderExtras,
} from "../../index.js";
import { isSecurityConcern } from "../../indexing/ignore.js";
import { getUriDescription } from "../../util/uri.js";
import { BaseContextProvider } from "../index.js";
import { asRecord, booleanValue } from "../unknownValue.js";

type OpenFilesOptions = {
  onlyPinned?: boolean;
};

class OpenFilesContextProvider extends BaseContextProvider<OpenFilesOptions> {
  static description: ContextProviderDescription = {
    title: "open",
    displayTitle: "開いているファイル",
    description: "現在開いているファイルを参照",
    type: "normal",
    renderInlineAs: "",
  };

  constructor(options?: unknown) {
    const record = asRecord(options);
    super({
      ...record,
      onlyPinned: booleanValue(record.onlyPinned),
    });
  }

  async getContextItems(
    query: string,
    extras: ContextProviderExtras,
  ): Promise<ContextItem[]> {
    const ide = extras.ide;
    const openFiles =
      this.options.onlyPinned === true
        ? await ide.getPinnedFiles()
        : await ide.getOpenFiles();
    const workspaceDirs = await extras.ide.getWorkspaceDirs();

    return Promise.all(
      openFiles.map(async (filepath: string) => {
        const { relativePathOrBasename, last2Parts, baseName } =
          getUriDescription(filepath, workspaceDirs);

        if (isSecurityConcern(filepath)) {
          return {
            description: last2Parts,
            content:
              "セキュリティ上の理由により、このファイルの内容は閲覧できません。",
            name: baseName,
            uri: {
              type: "file",
              value: filepath,
            },
          };
        }
        const content = await ide.readFile(filepath);

        return {
          description: last2Parts,
          content: `\`\`\`${relativePathOrBasename}\n${content}\n\`\`\``,
          name: baseName,
          uri: {
            type: "file",
            value: filepath,
          },
        };
      }),
    );
  }
}

export default OpenFilesContextProvider;
