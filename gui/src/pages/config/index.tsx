// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { useEffect, useLayoutEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { DeprecationBanner } from "../../components/DeprecationBanner";
import { TabButton } from "../../components/ui/TabButton";
import { useNavigationListener } from "../../hooks/useNavigationListener";
import { DEFAULT_CONFIG_TAB } from "../../util/navigation";
import { getAllTabs } from "./configTabs";

/**
 * 設定パネル。会話欄の右側の枠内に表示するため、
 * 上部にカテゴリの横並びタブ、その下にコンテンツを縦スクロールで配置する。
 * 閉じるボタンは持たず、開いているカテゴリタブの再押下で閉じる。
 */
function ConfigPage() {
  useNavigationListener();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tabParam = searchParams.get("tab");
  const activeTab =
    tabParam !== null && tabParam !== "" ? tabParam : DEFAULT_CONFIG_TAB;

  // パネル内では閉じるボタンを持たないため「戻る」タブは使わない
  const tabs = getAllTabs().filter((tab) => tab.id !== "back");
  const activeTabOption = tabs.find((tab) => tab.id === activeTab);

  const contentRef = useRef<HTMLDivElement>(null);
  // カテゴリごとの本文スクロール位置(セッション中保持)
  const scrollPositionsRef = useRef<Record<string, number>>({});
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;

  // スクロール発生時に現在のカテゴリの位置を記録する。
  // タブ切替直後に読むと新しい本文の高さで clamp されるためここで確保する
  useEffect(() => {
    const el = contentRef.current;
    if (!el) {
      return;
    }
    const handleScroll = () => {
      scrollPositionsRef.current[activeTabRef.current] = el.scrollTop;
    };
    el.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      el.removeEventListener("scroll", handleScroll);
    };
  }, []);

  // カテゴリが変わったら、そのカテゴリで最後に見ていた位置へ戻す
  // (未訪問なら先頭。スクロール容器はカテゴリ間で共通のため放置すると引き継がれる)
  useLayoutEffect(() => {
    const el = contentRef.current;
    if (!el) {
      return;
    }
    el.scrollTop = scrollPositionsRef.current[activeTab] ?? 0;
  }, [activeTab]);

  const handleTabClick = (tabId: string) => {
    if (tabId === activeTab) {
      // 開いているカテゴリを再押下 → パネルを閉じる
      void navigate("/");
      return;
    }
    void navigate(`/config?tab=${tabId}`);
  };

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      {/* ヘッダー: 現在のカテゴリ名 */}
      <div className="border-vsc-input-border flex shrink-0 items-center gap-2 border-0 border-b border-solid px-3 py-2">
        <span className="truncate font-medium" data-testid="config-panel-title">
          {activeTabOption?.label ?? "設定"}
        </span>
      </div>

      {/* カテゴリタブ: 横並び・折り返し。再押下で閉じる */}
      <nav
        aria-label="設定のカテゴリ"
        className="no-scrollbar flex shrink-0 flex-row flex-wrap items-center gap-1 px-2 py-2"
      >
        {tabs.map((tab) => (
          <div key={tab.id} className="shrink-0">
            <TabButton
              tabId={tab.id}
              label={tab.label}
              icon={tab.icon}
              isActive={activeTab === tab.id}
              onClick={() => {
                handleTabClick(tab.id);
              }}
            />
          </div>
        ))}
      </nav>

      {/* コンテンツ */}
      <div
        ref={contentRef}
        data-testid="config-panel-content"
        className="thin-scrollbar relative min-h-0 flex-1 overflow-y-auto"
      >
        <DeprecationBanner dismissable={true} />
        <div className="space-y-6 px-4 py-4">{activeTabOption?.component}</div>
      </div>
    </div>
  );
}

export default ConfigPage;
