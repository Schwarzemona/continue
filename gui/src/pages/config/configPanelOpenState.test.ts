// File name: configPanelOpenState.test.ts
// © 2026 Schwarzemona All rights reserved.
import { isConfigTab } from "../../util/navigation";
import {
  type ConfigPanelCache,
  getConfigPanelCache,
  setConfigPanelCache,
} from "../../util/webviewState";
import {
  getConfigPanelInitialRoute,
  saveConfigPanelOpenState,
} from "./configPanelState";

interface VsCodeStateMock {
  getState(): unknown;
  setState(next: unknown): void;
}

/** acquireVsCodeApi().setState/getState のモック(vscode グローバルに注入) */
function installVsCodeStateMock(): VsCodeStateMock {
  const mock: VsCodeStateMock = (() => {
    let state: unknown;
    return {
      getState: () => state,
      setState: (next: unknown) => {
        state = next;
      },
    };
  })();
  (globalThis as Record<string, unknown>).vscode = mock;
  return mock;
}

/** 検証済みの型を介さず configPanel キーへ生の値を流し込む */
function writeRawConfigPanelCache(cache: unknown): VsCodeStateMock {
  const mock = installVsCodeStateMock();
  mock.setState({ configPanel: cache });
  return mock;
}

beforeEach(() => {
  delete (globalThis as Record<string, unknown>).vscode;
});

test("getConfigPanelInitialRoute はキャッシュが無いと会話を表示する", () => {
  installVsCodeStateMock();
  expect(getConfigPanelInitialRoute()).toBe("/");
});

test("getConfigPanelInitialRoute は vscode API が無い環境でも会話を表示する", () => {
  expect(getConfigPanelInitialRoute()).toBe("/");
});

test("getConfigPanelInitialRoute は開いていたカテゴリを復元する", () => {
  installVsCodeStateMock();
  setConfigPanelCache({ open: true, tab: "rules" });

  expect(getConfigPanelInitialRoute()).toBe("/config?tab=rules");
});

test("getConfigPanelInitialRoute は閉状態なら会話を表示する", () => {
  installVsCodeStateMock();
  setConfigPanelCache({ open: false, tab: "rules" });

  expect(getConfigPanelInitialRoute()).toBe("/");
});

test("getConfigPanelInitialRoute は不正なカテゴリ保存値でも既定カテゴリで開く", () => {
  writeRawConfigPanelCache({ open: true, tab: "back" });

  expect(getConfigPanelInitialRoute()).toBe("/config?tab=settings");
});

test("getConfigPanelInitialRoute は open が不正な値ならキャッシュを無視する", () => {
  writeRawConfigPanelCache({ open: "yes", tab: "rules" });

  expect(getConfigPanelInitialRoute()).toBe("/");
});

test("saveConfigPanelOpenState は /config の tab パラメータを開状態として保存する", () => {
  installVsCodeStateMock();
  saveConfigPanelOpenState("/config", "?tab=models");

  expect(getConfigPanelCache()).toEqual({ open: true, tab: "models" });
});

test("saveConfigPanelOpenState は tab 省略時に既定カテゴリを保存する", () => {
  installVsCodeStateMock();
  saveConfigPanelOpenState("/config", "");

  expect(getConfigPanelCache()).toEqual({ open: true, tab: "settings" });
});

test("saveConfigPanelOpenState は閉じても最後のカテゴリを保持する", () => {
  installVsCodeStateMock();
  saveConfigPanelOpenState("/config", "?tab=rules");
  saveConfigPanelOpenState("/", "");

  expect(getConfigPanelCache()).toEqual({ open: false, tab: "rules" });
});

test("saveConfigPanelOpenState から保存した状態を getConfigPanelInitialRoute で復元できる", () => {
  installVsCodeStateMock();
  saveConfigPanelOpenState("/config", "?tab=indexing");

  expect(getConfigPanelInitialRoute()).toBe("/config?tab=indexing");
});

test("setConfigPanelCache は vscode API が無い環境で例外にならない", () => {
  const cache: ConfigPanelCache = { open: true, tab: "help" };
  expect(() => {
    setConfigPanelCache(cache);
  }).not.toThrow();
});

test("setConfigPanelCache は既存の webview state を置き換えない", () => {
  const mock = installVsCodeStateMock();
  mock.setState({ somethingElse: 1 });

  setConfigPanelCache({ open: true, tab: "tools" });

  expect((mock.getState() as Record<string, unknown>).somethingElse).toBe(1);
  expect(getConfigPanelCache()).toEqual({ open: true, tab: "tools" });
});

test("isConfigTab は有効なカテゴリのみ受け付ける", () => {
  expect(isConfigTab("models")).toBe(true);
  expect(isConfigTab("help")).toBe(true);
  // 「戻る」タブや不正値は拒否する
  expect(isConfigTab("back")).toBe(false);
  expect(isConfigTab("")).toBe(false);
  expect(isConfigTab(undefined)).toBe(false);
  expect(isConfigTab(null)).toBe(false);
  expect(isConfigTab(42)).toBe(false);
});
