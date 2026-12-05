// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import {
  CheckCircleIcon,
  ExclamationCircleIcon,
  ExclamationTriangleIcon,
} from "@heroicons/react/24/outline";
import { useContext, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../components";
import { IdeMessengerContext } from "../context/IdeMessenger";
import { isJetBrains } from "../util";
import { ROUTES } from "../util/navigation";
import {
  clearThemeLocalCache,
  setDocumentStylesFromTheme,
  THEME_COLORS,
  varWithFallback,
} from "./theme";

const ThemeTailwindClassExample = ({
  colorName,
  varNames,
  defaultColor,
  isMissing,
}: {
  colorName: string;
  varNames: string[];
  defaultColor: string;
  isMissing?: boolean;
}) => {
  return (
    <>
      <div className={`line-clamp-1 px-2 text-right break-all`}>
        {colorName}
      </div>
      <div
        className={`line-clamp-1 p-1 text-[9px] break-all ${isMissing ? "text-error" : ""}`}
        style={{
          backgroundColor: varWithFallback(
            colorName as keyof typeof THEME_COLORS,
          ),
        }}
      >
        {varNames.join(", ")}
      </div>
      <div
        className={`line-clamp-1 p-1 text-[9px] break-all`}
        style={{
          backgroundColor: defaultColor,
        }}
      >
        {defaultColor}
      </div>
    </>
  );
};

function ThemePage() {
  const navigate = useNavigate();
  const [listToggled, setListToggled] = useState(false);
  const ideMessenger = useContext(IdeMessengerContext);
  const jetbrains = useMemo(() => {
    return isJetBrains();
  }, []);

  const [missingVars, setMissingVars] = useState<string[]>([]);
  const refreshColors = () => {
    if (jetbrains) {
      // Jetbrains: get colors and check which ones are missing from theme
      void ideMessenger
        .request("jetbrains/getColors", undefined)
        .then((result) => {
          console.log(result);
          if (result.status === "success") {
            const missingColors = setDocumentStylesFromTheme(result.content);
            setMissingVars(missingColors);
          }
        });
    } else {
      // VS Code: find actual missing CSS variables
      const notFound: string[] = [];
      Object.entries(THEME_COLORS).forEach(([colorName, themeVals], idx) => {
        const found = false;
        themeVals.vars.forEach((cssVar) => {
          const value = getComputedStyle(
            document.documentElement,
          ).getPropertyValue(cssVar);
          if (!value) {
            notFound.push(`cssVar (choice #${idx + 1} for color ${colorName}`);
          }
        });
      });
      setMissingVars(notFound);
    }
  };

  useEffect(() => {
    refreshColors();
  }, []);

  return (
    <div className="flex flex-1 flex-col gap-3 px-2 py-2">
      <span
        className="flex cursor-pointer flex-row items-center gap-2"
        onClick={() => navigate(ROUTES.HOME)}
      >
        <span className="">←</span>
        会話に戻る
      </span>
      <h2 className="mt-0 mb-2 p-0 text-center font-semibold">
        テーマテスター
      </h2>
      <div className="border-border bg-background grid grid-cols-1 gap-4 rounded-md border border-solid p-4 md:grid-cols-2">
        <div className="col-span-2 flex gap-4">
          <p className="">標準テキスト</p>
          <p className="text-description">説明テキスト</p>
          <p className="text-description-muted">ミュートテキスト</p>
        </div>

        <button className="bg-primary text-primary-foreground hover:bg-primary-hover cursor-pointer rounded border-none px-4 py-2 disabled:cursor-not-allowed disabled:brightness-75">
          プライマリボタン
        </button>
        <button className="bg-secondary text-secondary-foreground hover:bg-secondary-hover cursor-pointer rounded border-none px-4 py-2 disabled:cursor-not-allowed disabled:brightness-75">
          セカンダリボタン
        </button>

        <div className="border-border rounded-md border border-solid p-3">
          標準ボーダー
        </div>

        <div className="border-border-focus rounded-md border border-solid p-3">
          フォーカスボーダー
        </div>

        <input
          className="border-input-border bg-input text-input-foreground placeholder:text-input-placeholder focus:border-border-focus rounded-md border border-solid p-2 focus:outline-none"
          placeholder="入力例"
        />

        <div className="border-border bg-badge text-badge-foreground inline-block rounded-full border border-solid p-2">
          <span className="px-2">バッジ</span>
        </div>

        <div className="flex items-center gap-2">
          <CheckCircleIcon className="text-success h-4 w-4" />
          <span className="text-success">成功</span>
        </div>
        <div className="flex items-center gap-2">
          <ExclamationCircleIcon className="text-warning h-4 w-4" />
          <span className="text-warning">警告</span>
        </div>
        <div className="flex items-center gap-2">
          <ExclamationTriangleIcon className="text-error h-4 w-4" />
          <span className="text-error">エラー</span>
        </div>

        <div
          onClick={() => setListToggled(!listToggled)}
          className={`cursor-pointer p-2 ${listToggled ? "bg-list-active text-list-active-foreground" : "bg-background text-foreground hover:bg-list-hover"}`}
        >
          リスト項目(クリック可)
        </div>
        <div className="border-border bg-editor text-editor-foreground rounded-sm border border-solid p-2">
          <span>エディター</span>
        </div>
        <table>
          <tbody>
            <tr>
              <td className="border-border border-b border-solid p-2">
                <span>偶数テーブル行</span>
              </td>
            </tr>
            <tr className="bg-table-oddRow">
              <td className="border-border border-b border-solid p-2">
                <span>奇数テーブル行</span>
              </td>
            </tr>
          </tbody>
        </table>
        <div>
          <span className="text-link">リンク</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="bg-findMatch">検索ヒット</span>
          <span className="bg-findMatch-selected">現在のヒット</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="">アクセント</span>
          <div className="bg-accent h-3 w-3" />
        </div>
      </div>
      <h2 className="mt-6 mb-2 font-semibold">テーマ管理</h2>
      <h2 className="mb-2 font-semibold">不足しているテーマカラー</h2>
      {missingVars.length > 0 ? (
        <div className="flex flex-col gap-1">
          {missingVars.map((varName) => (
            <div key={varName} className="">
              {varName}
            </div>
          ))}
        </div>
      ) : (
        <div className="">不足変数はありません</div>
      )}
      <Button onClick={refreshColors}>不足カラーを更新</Button>
      {jetbrains ? (
        <Button onClick={clearThemeLocalCache}>テーマキャッシュをクリア</Button>
      ) : null}
      <h2 className="mt-6 mb-2 font-semibold">全テーマカラー</h2>
      <div className="grid grid-cols-3">
        <div className="p-1">
          <span className="font-bold">テーマカラー</span>
        </div>
        <div className="p-1">
          <span className="font-bold">CSS変数</span>
        </div>
        <div className="p-1">
          <span className="font-bold">デフォルト</span>
        </div>
        {Object.entries(THEME_COLORS).map(([colorName, val]) => (
          <ThemeTailwindClassExample
            isMissing={missingVars.includes(colorName)}
            key={colorName}
            colorName={colorName}
            defaultColor={val.default}
            varNames={val.vars}
          />
        ))}
      </div>
    </div>
  );
}
export default ThemePage;
