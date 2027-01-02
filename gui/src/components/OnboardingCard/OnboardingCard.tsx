// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { OnboardingModes } from "core/protocol/core";
import { useEffect } from "react";
import { useAppSelector } from "../../redux/hooks";
import { getLocalStorage, setLocalStorage } from "../../util/localStorage";
import { ReusableCard } from "../ReusableCard";
import { OnboardingCardTabs } from "./components/OnboardingCardTabs";
import { OnboardingLocalTab } from "./components/OnboardingLocalTab";
import { OnboardingProvidersTab } from "./components/OnboardingProvidersTab";
import { useOnboardingCard } from "./hooks/useOnboardingCard";

export interface OnboardingCardState {
  show?: boolean;
  activeTab?: OnboardingModes;
}

interface OnboardingCardProps {
  isDialog?: boolean;
}

export function OnboardingCard({ isDialog }: OnboardingCardProps) {
  const { activeTab, close, setActiveTab } = useOnboardingCard();
  const config = useAppSelector((store) => store.config.config);

  if (getLocalStorage("onboardingStatus") === undefined) {
    setLocalStorage("onboardingStatus", "Started");
  }

  useEffect(() => {
    if (activeTab === undefined) {
      setActiveTab(OnboardingModes.API_KEY);
    }
  }, [activeTab, setActiveTab]);

  function renderTabContent() {
    switch (activeTab) {
      case OnboardingModes.API_KEY:
        return <OnboardingProvidersTab />;
      case OnboardingModes.LOCAL:
        return <OnboardingLocalTab />;
      case undefined:
      default:
        return <OnboardingProvidersTab />;
    }
  }

  const currentTab = activeTab ?? OnboardingModes.API_KEY;

  return (
    <ReusableCard
      showCloseButton={isDialog !== true && config.modelsByRole.chat.length > 0}
      onClose={close}
      testId="onboarding-card"
    >
      <OnboardingCardTabs activeTab={currentTab} onTabClick={setActiveTab} />
      {renderTabContent()}
    </ReusableCard>
  );
}
