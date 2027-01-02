// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import * as fs from "node:fs";
import * as path from "node:path";
import type { Registry } from "./interfaces/index.js";
import type { PackageIdentifier } from "./interfaces/slugs.js";

interface RegistryClientOptions {
  rootPath?: string;
}

export class RegistryClient implements Registry {
  private readonly rootPath?: string;

  constructor(options: RegistryClientOptions = {}) {
    this.rootPath = options.rootPath;
  }

  getContent(id: PackageIdentifier): Promise<string> {
    // Return pre-read content if available (for vscode-remote:// URIs in WSL)
    if (id.uriType === "file" && id.content !== undefined) {
      return Promise.resolve(id.content);
    }

    switch (id.uriType) {
      case "file":
        return Promise.resolve(this.getContentFromFilePath(id.fileUri));
      case "slug":
        // async を外したため、例外ではなく rejected promise で返す
        return Promise.reject(
          new Error("スラッグベースのパッケージ解決はサポートされていません"),
        );
      default:
        return Promise.reject(
          new Error(
            `未知のパッケージ識別子タイプです: ${(id as { uriType: string }).uriType}`,
          ),
        );
    }
  }

  private getContentFromFilePath(filepath: string): string {
    if (filepath.startsWith("file://")) {
      // For Windows file:///C:/path/to/file, we need to handle it properly
      // On other systems, we might have file:///path/to/file
      return fs.readFileSync(new URL(filepath), "utf8");
    } else if (path.isAbsolute(filepath)) {
      return fs.readFileSync(filepath, "utf8");
    }
    // Try to resolve relative to current working directory first
    const resolvedPath = path.resolve(filepath);
    if (fs.existsSync(resolvedPath)) {
      return fs.readFileSync(resolvedPath, "utf8");
    }
    // Fall back to rootPath if file doesn't exist relative to cwd
    if (this.rootPath !== undefined && this.rootPath !== "") {
      return fs.readFileSync(path.join(this.rootPath, filepath), "utf8");
    }
    throw new Error("相対ファイルパスに対する rootPath が指定されていません");
  }
}
