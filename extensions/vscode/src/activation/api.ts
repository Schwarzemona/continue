import type { IContextProvider } from "core";

import type { VsCodeExtension } from "../extension/VsCodeExtension";

export class VsCodeContinueApi {
  constructor(private readonly vscodeExtension: VsCodeExtension) {}

  registerCustomContextProvider(contextProvider: IContextProvider) {
    this.vscodeExtension.registerCustomContextProvider(contextProvider);
  }
}
