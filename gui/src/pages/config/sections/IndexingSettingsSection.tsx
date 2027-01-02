// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type {
  BrowserSerializedContinueConfig,
  ModelDescription,
  Tool,
} from "core";
import { Card } from "../../../components/ui/Card";
import { useAppSelector } from "../../../redux/hooks";
import { ConfigHeader } from "../components/ConfigHeader";
import IndexingProgress from "../features/indexing/IndexingProgress";
import { DocsSection } from "./DocsSection";

function CodebaseSubSection() {
  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h3 className="mb-0 font-semibold">コードベース索引</h3>
      </div>

      <Card>
        <div className="py-2">
          <IndexingProgress />
        </div>
      </Card>
    </div>
  );
}

// この判定に必要な項目だけを、欠けていてもよい形で受ける
// （部分的な config が渡される場合があるため）
type CodebaseIndexingConfig = Partial<
  Pick<
    BrowserSerializedContinueConfig,
    "contextProviders" | "selectedModelByRole" | "disableIndexing"
  >
> & { tools?: Tool[] };

export function getCodebaseIndexingStatus(config: CodebaseIndexingConfig) {
  const { contextProviders, tools, selectedModelByRole } = config;
  const embedModel: ModelDescription | null | undefined =
    selectedModelByRole?.embed;

  const hasCodebase =
    // dependsOnIndexing は型上 ContextIndexingType[] だが、true が来る場合もあるため
    // 真偽ではなく有無で判定する（空配列も従来どおり「依存あり」）
    (contextProviders?.some((provider) => provider.dependsOnIndexing != null) ??
      false) ||
    (tools?.some((tool) => tool.function.name === "codebase") ?? false);

  const willIndex =
    config.disableIndexing !== true &&
    embedModel !== null &&
    embedModel !== undefined &&
    hasCodebase;

  const reason =
    config.disableIndexing === true
      ? "索引作成が無効です"
      : embedModel === null || embedModel === undefined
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
  const { willIndex } = getCodebaseIndexingStatus(config);

  return (
    <>
      <ConfigHeader title="索引" />

      <IndexingStatusSetting />

      {willIndex && (
        <div className="space-y-8">
          <CodebaseSubSection />
          <DocsSection />
        </div>
      )}
    </>
  );
}
