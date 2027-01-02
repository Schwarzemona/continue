// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type {
  LLMInteractionStartChat,
  LLMInteractionStartComplete,
  LLMInteractionStartFim,
} from "core";
import Expander from "./Expander";
import Message from "./Message";

export interface StartProps {
  item:
    | LLMInteractionStartChat
    | LLMInteractionStartComplete
    | LLMInteractionStartFim;
}

/** 同名ツールが実際に多重登録されている場合に目立たせる */
function formatToolNames(toolNames: string[]): string {
  const counts = new Map<string, number>();
  for (const name of toolNames) {
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([name, count]) => (count > 1 ? `${name} ×${count} (重複)` : name))
    .join("\n");
}

function StartChatDetails({ item }: { item: LLMInteractionStartChat }) {
  const toolNames = item.toolNames;
  return (
    <>
      <Expander label="プロンプト">
        <div className="p-1">
          {item.messages.map((message, i) => (
            // ログに記録されたメッセージは静的不変で一意 id がないため
            // index キーが安全（意図的）。
            // eslint-disable-next-line @eslint-react/no-array-index-key -- static logged messages, no stable id
            <Message key={i} message={message}></Message>
          ))}
        </div>
      </Expander>
      {toolNames !== undefined && toolNames.length > 0 ? (
        <Expander label={`ツール (${toolNames.length})`}>
          <pre className="m-0">{formatToolNames(toolNames)}</pre>
        </Expander>
      ) : null}
      <Expander label="送信内容">
        {item.requestBody === undefined ? (
          <p className="text-description m-1">
            この経路では送信内容は記録されません。下の内部設定のみが表示されています。
          </p>
        ) : (
          <pre className="m-0">
            {JSON.stringify(item.requestBody, undefined, 2)}
          </pre>
        )}
        {item.requestNote !== undefined && item.requestNote !== "" && (
          <p className="text-description m-1">{item.requestNote}</p>
        )}
      </Expander>
      <Expander label="内部設定">
        <pre className="m-0">{JSON.stringify(item.options, undefined, 2)}</pre>
      </Expander>
    </>
  );
}

export default function Start({ item }: StartProps) {
  return (
    <div className="border-0 border-b-2 border-solid border-(--vscode-panel-border) p-1">
      {(() => {
        switch (item.kind) {
          case "startChat":
            return <StartChatDetails item={item} />;
          case "startComplete":
            return (
              <>
                <Expander label="プロンプト">
                  <pre className="m-0">{item.prompt}</pre>
                </Expander>
                <Expander label="設定">
                  <pre className="m-0">
                    {JSON.stringify(item.options, undefined, 2)}
                  </pre>
                </Expander>
              </>
            );
            break;
          case "startFim":
            return (
              <>
                <Expander label="接頭辞">
                  <pre className="m-0">{item.prefix}</pre>
                </Expander>
                <Expander label="接尾辞">
                  <pre className="m-0">{item.suffix}</pre>
                </Expander>
                <Expander label="設定">
                  <pre className="m-0">
                    {JSON.stringify(item.options, undefined, 2)}
                  </pre>
                </Expander>
              </>
            );
        }
      })()}
    </div>
  );
}
