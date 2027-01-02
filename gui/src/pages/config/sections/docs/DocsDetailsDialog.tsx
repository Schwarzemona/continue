// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { DocsIndexingDetails } from "core";
import { Fragment, use, useCallback, useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { Tooltip } from "react-tooltip";
import { SecondaryButton } from "../../../../components";
import { IdeMessengerContext } from "../../../../context/IdeMessenger";
import {
  setDialogMessage,
  setShowDialog,
} from "../../../../redux/slices/uiSlice";

interface DocsDetailsDialogProps {
  startUrl: string;
}

function DocsDetailsDialog({ startUrl }: DocsDetailsDialogProps) {
  const dispatch = useDispatch();

  const ideMessenger = use(IdeMessengerContext);

  const closeDialog = () => {
    dispatch(setShowDialog(false));
    dispatch(setDialogMessage(undefined));
  };

  const [isLoading, setIsLoading] = useState(false);
  const [isError, setIsError] = useState(false);
  const [data, setData] = useState<DocsIndexingDetails | undefined>(undefined);

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    setIsError(false);

    try {
      const response = await ideMessenger.request("docs/getDetails", {
        startUrl,
      });
      if (response.status === "error") {
        throw new Error(response.error);
      }
      setData(response.content);
    } catch (_error) {
      setIsError(true);
    } finally {
      setIsLoading(false);
    }
    // ideMessenger は context の singleton、startUrl はダイアログの固定引数
  }, [ideMessenger, startUrl]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  let comp = <div>読み込み中...</div>;
  if (!isLoading) {
    if (isError) {
      comp = (
        <div>
          <div>ドキュメント詳細の取得にエラーが発生しました</div>
          <SecondaryButton
            onClick={() => {
              void fetchData();
            }}
          >
            再試行
          </SecondaryButton>
        </div>
      );
    }
    if (data) {
      // 型上は必須だが、欠けた応答でも描画が落ちないよう undefined を含めて受ける
      const chunks = data.chunks as DocsIndexingDetails["chunks"] | undefined;
      comp = (
        <div className="flex flex-col gap-0.5">
          <p className="m-0 mt-2 p-0 text-stone-500">{`タイトル: ${data.config.title}`}</p>
          {chunks === undefined || chunks.length === 0 ? (
            <div>記事のチャンクがありません</div>
          ) : (
            <div className="relative mt-2 h-[300px] overflow-auto">
              <table className="w-full border-collapse">
                <thead className="bg-vsc-background sticky top-0 text-left">
                  <tr>
                    <th className="py-1">ファイルパス</th>
                    <th>コンテンツ</th>
                  </tr>
                </thead>
                <tbody className="h-20 overflow-y-scroll">
                  {chunks.map((chunk, i) => {
                    const contentToolTipId = `docs-content-peek-${i}`;
                    const urlToolTipId = `docs-url-peek-${i}`;
                    return (
                      // チャンクに一意 id はない（同一ファイルが複数チャンクに分割される）。
                      // 行はダイアログ表示中は静的で tooltip id も index 連動のため
                      // index キーが安全（意図的）。
                      // eslint-disable-next-line @eslint-react/no-array-index-key -- chunks have no stable id; tooltip ids are index-based
                      <Fragment key={i}>
                        <tr className="">
                          <td
                            className="cursor-pointer px-1"
                            data-tooltip-id={urlToolTipId}
                            data-tooltip-delay-show={500}
                          >
                            <span className="truncate-start max-w-[200px]">
                              {chunk.filepath}
                            </span>
                          </td>
                          <td
                            className="cursor-pointer px-1"
                            data-tooltip-id={contentToolTipId}
                            data-tooltip-delay-show={500}
                          >
                            <span className="line-clamp-1">
                              {chunk.content}
                            </span>
                          </td>
                        </tr>
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
              {/* Rending tooltips here because div can't be child of tbody apparently */}
              {chunks.map((chunk, i) => {
                const contentToolTipId = `docs-content-peek-${i}`;
                const urlToolTipId = `docs-url-peek-${i}`;
                return (
                  // 上表の行と同一の index 連動で tooltip を対応させるため
                  // index キーが安全（意図的）。
                  // eslint-disable-next-line @eslint-react/no-array-index-key -- chunks have no stable id; tooltip ids are index-based
                  <Fragment key={i}>
                    <Tooltip
                      id={urlToolTipId}
                      place="top"
                      className="max-w-full"
                    >
                      {chunk.filepath}
                    </Tooltip>
                    <Tooltip
                      key={contentToolTipId}
                      id={contentToolTipId}
                      place="top"
                      className="max-h-[300px] max-w-[170px] overflow-y-auto"
                    >
                      {chunk.content}
                    </Tooltip>
                  </Fragment>
                );
              })}
            </div>
          )}
        </div>
      );
    }
  }

  return (
    <div className="px-2 py-4 sm:px-4">
      <h3>ドキュメント索引</h3>
      <p
        className="text-lightgray m-0 mt-1 cursor-pointer p-0 hover:underline"
        onClick={(e) => {
          e.stopPropagation();
          ideMessenger.post("openUrl", startUrl);
        }}
      >
        {startUrl}
      </p>
      {comp}
      <div className="flex flex-row justify-end">
        <SecondaryButton onClick={closeDialog}>閉じる</SecondaryButton>
      </div>
    </div>
  );
}

export default DocsDetailsDialog;
