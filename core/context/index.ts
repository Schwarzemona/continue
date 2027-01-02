// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type {
  ContextItem,
  ContextProviderDescription,
  ContextProviderExtras,
  ContextSubmenuItem,
  IContextProvider,
  LoadSubmenuItemsArgs,
} from "../index.js";
import { asRecord } from "./unknownValue.js";

/**
 * options は設定ファイルの params 由来で、型の保証がない。
 * 基底では「レコードであること」だけを保証し、既知フィールドの
 * 型検証は各サブクラスのコンストラクタ（parse 関数）で行う。
 * 未知のフィールドはそのまま残す（name など外部が参照し得るため）。
 */
export abstract class BaseContextProvider<
  TOptions extends object = Record<string, unknown>,
> implements IContextProvider {
  options: TOptions;

  constructor(options?: unknown) {
    this.options = asRecord(options) as TOptions;
  }

  static description: ContextProviderDescription;

  get description(): ContextProviderDescription {
    return (this.constructor as typeof BaseContextProvider).description;
  }

  // Maybe just include the chat message in here. Should never have to go back to the context provider once you have the information.
  abstract getContextItems(
    query: string,
    extras: ContextProviderExtras,
  ): Promise<ContextItem[]>;

  loadSubmenuItems(_args: LoadSubmenuItemsArgs): Promise<ContextSubmenuItem[]> {
    return Promise.resolve([]);
  }

  get deprecationMessage(): string | null {
    return null;
  }
}

/**
 * プロバイダークラス一覧の型。サブクラスごとに options の型が異なるため、
 * コンストラクタは unknown を受け、インスタンスは既定の options 型で扱う。
 */
export type ContextProviderClass = (abstract new (
  options?: unknown,
) => BaseContextProvider) & {
  description: ContextProviderDescription;
};
