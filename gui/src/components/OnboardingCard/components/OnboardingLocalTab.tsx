// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import {
  ArrowTopRightOnSquareIcon,
  CheckCircleIcon,
  CommandLineIcon,
} from "@heroicons/react/24/outline";
import { LOCAL_ONBOARDING_CHAT_TITLE } from "core/config/onboarding";
import { OnboardingModes } from "core/protocol/core";
import { use, useEffect, useState } from "react";
import { Button, StyledActionButton } from "../..";
import { useAuth } from "../../../context/Auth";
import { IdeMessengerContext } from "../../../context/IdeMessenger";
import { useAppDispatch } from "../../../redux/hooks";
import { setDialogMessage, setShowDialog } from "../../../redux/slices/uiSlice";
import { updateSelectedModelByRole } from "../../../redux/thunks/updateSelectedModelByRole";
import { useSubmitOnboarding } from "../hooks/useSubmitOnboarding";

const LLAMA_CPP_URL = "https://github.com/ggml-org/llama.cpp";
const SERVER_COMMAND = "llama-server -m model.gguf --port 8080";
const CONNECTION_CHECK_INTERVAL_MS = 5000;

interface OnboardingLocalTabProps {
  isDialog?: boolean;
}

export function OnboardingLocalTab({ isDialog }: OnboardingLocalTabProps) {
  const dispatch = useAppDispatch();
  const ideMessenger = use(IdeMessengerContext);
  const { submitOnboarding } = useSubmitOnboarding(
    OnboardingModes.LOCAL,
    isDialog,
  );
  const { selectedProfile } = useAuth();
  const [servedModels, setServedModels] = useState<string[]>([]);
  const isServerConnected = servedModels.length > 0;

  useEffect(() => {
    const checkConnection = async () => {
      const response = await ideMessenger.request("models/fetch", {
        provider: "llama.cpp",
      });
      const content =
        response.status === "success"
          ? (response.content as { name: string }[] | null | undefined)
          : undefined;
      if (content != null) {
        setServedModels(content.map((model) => model.name));
      } else {
        setServedModels([]);
      }
    };

    void checkConnection();
    const intervalId = setInterval(() => {
      void checkConnection();
    }, CONNECTION_CHECK_INTERVAL_MS);
    return () => {
      clearInterval(intervalId);
    };
  }, [ideMessenger]);

  const onClickCloseDialog = () => {
    if (isDialog === true) {
      dispatch(setDialogMessage(undefined));
      dispatch(setShowDialog(false));
    }
  };

  const onClickConnect = () => {
    submitOnboarding();
    onClickCloseDialog();

    void dispatch(
      updateSelectedModelByRole({
        selectedProfile,
        role: "chat",
        modelTitle: LOCAL_ONBOARDING_CHAT_TITLE,
      }),
    );
  };

  const onClickSkip = () => {
    submitOnboarding();
    onClickCloseDialog();

    ideMessenger.post("config/openProfile", { profileId: undefined });
  };

  return (
    <div className="flex h-full w-full items-center justify-center">
      <div className="w-full max-w-md">
        <div className="mt-3 flex flex-col gap-1 px-2">
          <p className="text-foreground mb-1 leading-tight font-semibold">
            1. llama.cpp を入手する
          </p>
          <StyledActionButton
            onClick={() => {
              ideMessenger.post("openUrl", LLAMA_CPP_URL);
            }}
          >
            <span className="text-link mr-1 line-clamp-1 py-2 underline">
              {LLAMA_CPP_URL}
            </span>
            <ArrowTopRightOnSquareIcon width={16} height={16} />
          </StyledActionButton>

          <p className="text-foreground mt-4 mb-1 font-semibold">
            2. llama-server を起動する
          </p>
          <StyledActionButton
            onClick={() => {
              ideMessenger.post("copyText", { text: SERVER_COMMAND });
            }}
            className="gap-2"
          >
            <p className="lines m-0 px-0 py-2 font-mono">{SERVER_COMMAND}</p>
            <CommandLineIcon width={16} height={16} />
          </StyledActionButton>

          <p className="text-foreground mt-4 mb-1 font-semibold">
            3. サーバーの接続を確認する
          </p>
          {isServerConnected ? (
            <div className="flex items-center justify-between">
              <p className="lines mr-1 w-3/4 font-mono leading-none">
                {`http://127.0.0.1:8080 で稼働中 (${servedModels.join(", ")})`}
              </p>
              <CheckCircleIcon
                width={24}
                height={24}
                className="text-emerald-600"
              />
            </div>
          ) : (
            <p className="text-description-muted py-2">
              llama-server が起動すると自動的に検出されます
            </p>
          )}

          <div className="mt-4 w-full">
            <Button
              onClick={onClickConnect}
              className="w-full cursor-pointer hover:opacity-90"
              disabled={!isServerConnected}
            >
              接続
            </Button>
            <div className="w-full text-center">
              <span
                className="text-description-muted cursor-pointer underline"
                onClick={onClickSkip}
              >
                スキップして手動で設定する
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
