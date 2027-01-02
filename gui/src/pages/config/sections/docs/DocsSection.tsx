// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { parseConfigYaml } from "@continuedev/config-yaml";
import type { IndexingStatus } from "core";
import { useMemo } from "react";
import { EmptyState } from "../../../../components/ui/EmptyState";
import { useAuth } from "../../../../context/Auth";
import { useAppSelector } from "../../../../redux/hooks";
import DocsIndexingStatus from "./DocsIndexingStatus";

function DocsIndexingStatuses() {
  const config = useAppSelector((store) => store.config.config);
  // Record の添字アクセスは未登録時に undefined を返す（型は含まない）
  const indexingStatuses = useAppSelector(
    (store): Record<string, IndexingStatus | undefined> =>
      store.indexing.indexing.statuses,
  );
  const { selectedProfile } = useAuth();
  const mergedDocs = useMemo(() => {
    const parsed =
      selectedProfile?.rawYaml !== undefined && selectedProfile.rawYaml !== ""
        ? parseConfigYaml(selectedProfile.rawYaml)
        : undefined;
    return (config.docs ?? []).map((doc, index) => ({
      doc,
      docFromYaml: parsed?.docs?.[index],
    }));
  }, [config.docs, selectedProfile?.rawYaml]);

  const sortedConfigDocs = useMemo(() => {
    // 未知の status 文字列は末尾（4）に落とすため string で受ける
    const sorter = (status: string) => {
      if (status === "complete") return 0;
      if (status === "indexing" || status === "paused") return 1;
      if (status === "failed") return 2;
      if (status === "aborted" || status === "pending") return 3;
      return 4;
    };

    const docs = [...mergedDocs];
    docs.sort((a, b) => {
      const statusA = indexingStatuses[a.doc.startUrl]?.status ?? "pending";
      const statusB = indexingStatuses[b.doc.startUrl]?.status ?? "pending";

      // First, compare by status
      const statusCompare = sorter(statusA) - sorter(statusB);
      if (statusCompare !== 0) return statusCompare;

      // If status is the same, sort by presence of icon
      const hasIconA =
        a.doc.faviconUrl !== undefined && a.doc.faviconUrl !== "";
      const hasIconB =
        b.doc.faviconUrl !== undefined && b.doc.faviconUrl !== "";
      return hasIconB === hasIconA ? 0 : hasIconB ? 1 : -1;
    });
    return docs;
  }, [mergedDocs, indexingStatuses]);

  if (sortedConfigDocs.length === 0) {
    return (
      <EmptyState message="ドキュメントのソースが設定されていません。「+」ボタンをクリックするとドキュメントを追加できます。" />
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-col overflow-x-hidden overflow-y-auto pr-2">
        {sortedConfigDocs.map((docConfig) => {
          return (
            <div
              key={docConfig.doc.startUrl}
              className="flex items-center gap-2"
            >
              <div className="grow">
                <DocsIndexingStatus
                  docFromYaml={docConfig.docFromYaml}
                  docConfig={docConfig.doc}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default DocsIndexingStatuses;
