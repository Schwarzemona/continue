// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { useMemo } from "react";
import Shortcut from "../../../../components/gui/Shortcut";
import { isJetBrains } from "../../../../util";

interface KeyboardShortcutProps {
  shortcut: string;
  description: string;
  isEven: boolean;
}

function KeyboardShortcut(props: KeyboardShortcutProps) {
  return (
    <div
      className={`flex flex-col items-start p-2 sm:flex-row sm:items-center ${props.isEven ? "" : "bg-table-oddRow"}`}
    >
      <div className="w-full grow pr-4 pb-1 sm:w-auto sm:pb-0">
        <span className="block wrap-break-word">{props.description}:</span>
      </div>
      <div className="shrink-0 whitespace-nowrap">
        <Shortcut>{props.shortcut}</Shortcut>
      </div>
    </div>
  );
}

// Shortcut strings will be rendered correctly based on the platform by the Shortcut component
const vscodeShortcuts: Omit<KeyboardShortcutProps, "isEven">[] = [
  {
    shortcut: "cmd '",
    description: "選択モデルの切り替え",
  },
  {
    shortcut: "cmd I",
    description: "ハイライトコードを編集",
  },
  {
    shortcut: "cmd L",
    description:
      "新しい会話 / 選択したコードで新しい会話 / 会話にフォーカスがある場合はContinueのサイドバーを閉じる",
  },
  {
    shortcut: "cmd backspace",
    description: "生成を停止",
  },
  {
    shortcut: "cmd shift I",
    description: "インライン編集のフォーカスの切り替え",
  },
  {
    shortcut: "cmd shift L",
    description:
      "現在の会話にフォーカス / 選択したコードを現在の会話に追加 / 会話にフォーカスがある場合はContinueサイドバーを閉じる",
  },
  {
    shortcut: "cmd shift R",
    description: "デバッグ端末",
  },
  {
    shortcut: "cmd shift backspace",
    description: "差分を却下",
  },
  {
    shortcut: "cmd shift enter",
    description: "差分を承認",
  },
  {
    shortcut: "alt cmd N",
    description: "最初の差分を却下",
  },
  {
    shortcut: "alt cmd Y",
    description: "最初の差分を承認",
  },
  {
    shortcut: "cmd K cmd A",
    description: "オートコンプリート有効の切り替え",
  },
  {
    shortcut: "cmd alt space",
    description: "オートコンプリートを実行する",
  },
  {
    shortcut: "cmd K cmd M",
    description: "フルスクリーンの切り替え",
  },
];

const jetbrainsShortcuts: Omit<KeyboardShortcutProps, "isEven">[] = [
  {
    shortcut: "cmd '",
    description: "選択されたモデルの切り替え",
  },
  {
    shortcut: "cmd I",
    description: "ハイライトされたコードを編集",
  },
  {
    shortcut: "cmd J",
    description:
      "新しい会話 / 選択したコードで新しい会話 / 会話にフォーカスがある場合はContinueサイドバーを閉じる",
  },
  {
    shortcut: "cmd backspace",
    description: "応答を停止",
  },
  {
    shortcut: "cmd shift I",
    description: "インライン編集のフォーカスの切り替え",
  },
  {
    shortcut: "cmd shift J",
    description:
      "現在の会話にフォーカス / 選択したコードを現在の会話に追加 / 会話にフォーカスがある場合はContinueサイドバーを閉じる",
  },
  {
    shortcut: "cmd shift backspace",
    description: "差分を却下",
  },
  {
    shortcut: "cmd shift enter",
    description: "差分を承認",
  },
  {
    shortcut: "alt shift J",
    description: "クイック入力",
  },
  {
    shortcut: "alt cmd J",
    description: "サイドバーの表示/非表示",
  },
];

function KeyboardShortcuts() {
  const shortcuts = useMemo(() => {
    return isJetBrains() ? jetbrainsShortcuts : vscodeShortcuts;
  }, []);

  return (
    <div className="h-full overflow-auto">
      <h3 className="mb-3">キーボードショートカット</h3>
      <div>
        {shortcuts.map((shortcut, i) => {
          return (
            <KeyboardShortcut
              key={i}
              shortcut={shortcut.shortcut}
              description={shortcut.description}
              isEven={i % 2 === 0}
            />
          );
        })}
      </div>
    </div>
  );
}

export default KeyboardShortcuts;
