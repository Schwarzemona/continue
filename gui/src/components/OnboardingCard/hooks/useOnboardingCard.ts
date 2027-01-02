// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { OnboardingModes } from "core/protocol/core";
import { useNavigate } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "../../../redux/hooks";
import {
  setDialogMessage,
  setOnboardingCard,
  setShowDialog,
} from "../../../redux/slices/uiSlice";
import { getLocalStorage, setLocalStorage } from "../../../util/localStorage";
import type { OnboardingCardState } from "../OnboardingCard";

export interface UseOnboardingCard {
  show: OnboardingCardState["show"];
  activeTab: OnboardingCardState["activeTab"];
  setActiveTab: (tab: OnboardingModes) => void;
  open: (tab?: OnboardingModes) => void;
  close: (isDialog?: boolean) => void;
}

export function useOnboardingCard(): UseOnboardingCard {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();

  const onboardingCard = useAppSelector((state) => state.ui.onboardingCard);
  // ローカル設定が読み込まれてモデルが選ばれているなら、APIキー入力の
  // オンボーディングを初期表示で出す必要はない
  const hasSelectedChatModel = useAppSelector(
    (state) => !!state.config.config.selectedModelByRole.chat,
  );
  const configLoading = useAppSelector((state) => state.config.loading);

  const onboardingStatus = getLocalStorage("onboardingStatus");
  const hasDismissedOnboardingCard = getLocalStorage(
    "hasDismissedOnboardingCard",
  );

  let show: boolean;

  // Always show if we explicitly want to, e.g. setting up keys
  if (onboardingCard.show === true) {
    show = true;
  } else {
    // 設定読み込み中はモデル選択の有無がまだ分からないため出さない
    show =
      !configLoading &&
      onboardingStatus !== "Completed" &&
      hasDismissedOnboardingCard !== true &&
      !hasSelectedChatModel;
  }

  function open(tab?: OnboardingModes) {
    void navigate("/");
    dispatch(
      setOnboardingCard({
        show: true,
        activeTab: tab ?? OnboardingModes.API_KEY,
      }),
    );
  }

  function close(isDialog = false) {
    setLocalStorage("hasDismissedOnboardingCard", true);
    dispatch(setOnboardingCard({ show: false }));
    if (isDialog) {
      dispatch(setDialogMessage(undefined));
      dispatch(setShowDialog(false));
    }
  }

  function setActiveTab(tab: OnboardingModes) {
    dispatch(setOnboardingCard({ show: true, activeTab: tab }));
  }

  return {
    show,
    setActiveTab,
    open,
    close,
    activeTab: onboardingCard.activeTab,
  };
}
