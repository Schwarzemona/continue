// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { BrowserSerializedContinueConfig } from "core";
import { Card } from "../../../components/ui";
import { useAppSelector } from "../../../redux/hooks";
import { ConfigHeader } from "../components/ConfigHeader";
import IndexingProgress from "../features/indexing";
import { DocsSection } from "./DocsSection";

function CodebaseSubSection() {
  const config = useAppSelector((state) => state.config.config);

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h3 className="mb-0 font-semibold">コードベース索引</h3>
      </div>

      <Card>
        <div className="py-2">
          {config.disableIndexing ? (
            <div className="p-1">
              <p className="text-center font-semibold">
                索引作成は無効になっています
              </p>
            </div>
          ) : (
            <IndexingProgress />
          )}
        </div>
      </Card>
    </div>
  );
}

export function getCodebaseIndexingStatus(
  config: BrowserSerializedContinueConfig,
) {
  const hasCodebase =
    !!config.contextProviders?.some((provider) => provider.dependsOnIndexing) ||
    !!config.tools?.some((tool) => tool.function.name === "codebase");

  const willIndex =
    !(config.disableIndexing ?? false) &&
    !!config.selectedModelByRole?.embed &&
    hasCodebase;

  const reason = config.disableIndexing
    ? "索引作成が無効です"
    : !config.selectedModelByRole?.embed
      ? "組み込みモデルがありません"
      : !hasCodebase
        ? "コードベースのプロバイダー/ツールがありません"
        : "";

  return { willIndex, reason };
}

function IndexingStatusSetting() {
  const config = useAppSelector((state) => state.config.config);
  const { willIndex, reason } = getCodebaseIndexingStatus(config);

  return (
    <div className="mb-6">
      <h3 className="mb-0 font-semibold">
        {willIndex ? "索引作成: 有効" : "索引作成: 無効"}
      </h3>
      {reason && <div className="text-description mt-1">{reason}</div>}
    </div>
  );
}

export function IndexingSettingsSection() {
  const config = useAppSelector((state) => state.config.config);
  const disableIndexing = config.disableIndexing ?? false;

  return (
    <>
      <ConfigHeader title="索引" />

      <IndexingStatusSetting />

      {!disableIndexing && (
        <div className="space-y-8">
          <CodebaseSubSection />
          <DocsSection />
        </div>
      )}
    </>
  );
}
