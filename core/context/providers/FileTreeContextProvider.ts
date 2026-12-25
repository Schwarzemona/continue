// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type {
  ContextItem,
  ContextProviderDescription,
  ContextProviderExtras,
} from "../../index.js";
import { walkDir } from "../../indexing/walkDir.js";
import { findUriInDirs, getUriPathBasename } from "../../util/uri.js";
import { BaseContextProvider } from "../index.js";

interface Directory {
  name: string;
  files: string[];
  directories: Directory[];
}

function formatFileTree(tree: Directory, indentation = ""): string {
  let result = "";
  for (const file of tree.files) {
    result += `${indentation}${file}\n`;
  }

  for (const directory of tree.directories) {
    result += `${indentation}${directory.name}/\n`;
    result += formatFileTree(directory, `${indentation}  `);
  }

  return result;
}

class FileTreeContextProvider extends BaseContextProvider {
  static description: ContextProviderDescription = {
    title: "tree",
    displayTitle: "ファイルツリー",
    description: "ファイルツリーの表現を追加",
    type: "normal",
    renderInlineAs: "",
  };

  async getContextItems(
    query: string,
    extras: ContextProviderExtras,
  ): Promise<ContextItem[]> {
    const workspaceDirs = await extras.ide.getWorkspaceDirs();
    const trees = [];

    for (const workspaceDir of workspaceDirs) {
      const subDirTree: Directory = {
        name: getUriPathBasename(workspaceDir),
        files: [],
        directories: [],
      };

      const uris = await walkDir(workspaceDir, extras.ide, {
        source: "get context items - file tree",
      });
      const relativePaths = uris.map(
        (uri) => findUriInDirs(uri, [workspaceDir]).relativePathOrBasename,
      );

      for (const path of relativePaths) {
        const parts = path.split("/");

        let currentTree = subDirTree;
        for (const part of parts.slice(0, -1)) {
          let dir = currentTree.directories.find((d) => d.name === part);
          if (!dir) {
            dir = { name: part, files: [], directories: [] };
            currentTree.directories.push(dir);
          }
          currentTree = dir;
        }

        const leafName = parts.pop();
        if (leafName !== undefined) {
          currentTree.files.push(leafName);
        }
      }

      trees.push(formatFileTree(subDirTree));
    }

    return [
      {
        content: `現在のワークスペースのファイルツリーは以下の通りです:\n\n${trees.join(
          "\n\n",
        )}`,
        name: "ファイルツリー",
        description: "ファイルツリー",
      },
    ];
  }
}

export default FileTreeContextProvider;
