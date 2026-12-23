// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import {
  ArrowDownOnSquareIcon,
  PencilSquareIcon,
  TrashIcon,
} from "@heroicons/react/24/outline";
import type { BaseSessionMetadata } from "core";
import { getUriPathBasename } from "core/util/uri";
import type React from "react";
import { use, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Input } from "..";
import { IdeMessengerContext } from "../../context/IdeMessenger";
import { useAppDispatch, useAppSelector } from "../../redux/hooks";
import { exitEdit } from "../../redux/thunks/edit";
import {
  deleteSession,
  getSession,
  loadSession,
  updateSession,
} from "../../redux/thunks/session";

import HeaderButtonWithToolTip from "../gui/HeaderButtonWithToolTip";
import { ToolTip } from "../gui/Tooltip";

export function HistoryTableRow({
  sessionMetadata,
  index,
}: {
  sessionMetadata: BaseSessionMetadata;
  index: number;
}) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const ideMessenger = use(IdeMessengerContext);

  const [hovered, setHovered] = useState(false);
  const [editing, setEditing] = useState(false);
  // 編集中の未確定タイトル。null は「未編集 = 最新の sessionMetadata.title を表示」を意味する。
  // effect で props から同期せず、編集開始時にリセットする派生状態として扱う。
  const [titleEditOverride, setTitleEditOverride] = useState<string | null>(
    null,
  );
  const sessionTitleEditValue = titleEditOverride ?? sessionMetadata.title;
  const currentSessionId = useAppSelector((state) => state.session.id);

  const shareSession = async (sessionId: string) => {
    await ideMessenger.request("session/share", {
      sessionId,
    });
  };

  const handleKeyUp = async (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      if (sessionTitleEditValue !== sessionMetadata.title) {
        // imperfect solution of loading session just to update it
        // but fine for now, pretty low latency
        const currentSession = await getSession(
          ideMessenger,
          sessionMetadata.sessionId,
        );
        await dispatch(
          updateSession({
            ...currentSession,
            title: sessionTitleEditValue,
          }),
        );
      }
      setEditing(false);
    } else if (e.key === "Escape") {
      setTitleEditOverride(null);
      setEditing(false);
    }
  };

  const handleRowClick = async () => {
    await dispatch(exitEdit({}));
    if (sessionMetadata.sessionId !== currentSessionId) {
      await dispatch(
        loadSession({
          sessionId: sessionMetadata.sessionId,
          saveCurrentSession: true,
        }),
      );
    }
    void navigate("/");
  };

  return (
    <tr
      onMouseEnter={() => {
        setHovered(true);
      }}
      onMouseLeave={() => {
        setHovered(false);
      }}
      data-testid={`history-row-${index}`}
      className="hover:bg-input relative mb-2 box-border flex w-full cursor-pointer overflow-hidden rounded-lg p-3"
      onClick={() => {
        void handleRowClick();
      }}
    >
      <td className="flex-1 cursor-pointer space-y-1">
        {editing ? (
          <div>
            <Input
              type="text"
              className="w-full"
              ref={(titleInput) => {
                titleInput?.focus();
              }}
              value={sessionTitleEditValue}
              onChange={(e) => {
                setTitleEditOverride(e.target.value);
              }}
              onKeyUp={(e) => {
                void handleKeyUp(e);
              }}
              onBlur={() => {
                setEditing(false);
              }}
            />
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <span className="line-clamp-1 font-semibold break-all">
              {sessionMetadata.title}
            </span>

            {sessionMetadata.messageCount !== undefined && (
              <ToolTip
                content={`${sessionMetadata.messageCount}つのメッセージ${
                  sessionMetadata.messageCount === 1 ? "が" : "が"
                }このセッションに存在します。`}
              >
                <span className="bg-vsc-background text-secondary-foreground ml-auto inline-flex items-center rounded-full px-2 py-1 font-medium">
                  {sessionMetadata.messageCount}
                </span>
              </ToolTip>
            )}
          </div>
        )}

        <div className="text-description-muted flex">
          <span className="line-clamp-1 break-all">
            {getUriPathBasename(sessionMetadata.workspaceDirectory || "")}
          </span>
          {/* Uncomment to show the date */}
          {/* <span className="inline-block ml-auto">
                {date.toLocaleString("en-US", {
                  year: "2-digit",
                  month: "2-digit",
                  day: "2-digit",
                  hour: "numeric",
                  minute: "2-digit",
                  hour12: true,
                })}
              </span> */}
        </div>
      </td>

      {hovered && !editing && (
        <td className="bg-input absolute top-12 right-2 ml-auto flex -translate-y-1/2 transform items-center gap-x-1 rounded-full px-2 py-1 shadow-md">
          {
            <>
              <HeaderButtonWithToolTip
                text="タイトル変更"
                onClick={(e) => {
                  e.stopPropagation();
                  setTitleEditOverride(null);
                  setEditing(true);
                }}
              >
                <PencilSquareIcon width="1em" height="1em" />
              </HeaderButtonWithToolTip>
              <HeaderButtonWithToolTip
                text="会話をMarkdownとして保存"
                onClick={(e) => {
                  e.stopPropagation();
                  void shareSession(sessionMetadata.sessionId);
                }}
              >
                <ArrowDownOnSquareIcon width="1em" height="1em" />
              </HeaderButtonWithToolTip>
              <HeaderButtonWithToolTip
                text="消去"
                onClick={(e) => {
                  e.stopPropagation();
                  void dispatch(deleteSession(sessionMetadata.sessionId));
                }}
              >
                <TrashIcon width="1em" height="1em" />
              </HeaderButtonWithToolTip>
            </>
          }
        </td>
      )}
    </tr>
  );
}
