// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { useAuth } from "../../context/Auth";
import { AssistantOption } from "./AssistantOption";

interface AssistantOptionsProps {
  selectedProfileId: string | undefined;
  onClose: () => void;
}

export function AssistantOptions({
  selectedProfileId,
  onClose,
}: AssistantOptionsProps) {
  const { profiles } = useAuth();

  return (
    <div className="thin-scrollbar flex max-h-32 flex-col overflow-y-auto">
      {profiles?.length === 0 ? (
        <div className="text-vsc-foreground px-3 py-2 opacity-70">
          設定が見つかりません
        </div>
      ) : (
        profiles?.map((profile) => (
          <AssistantOption
            key={profile.id}
            profile={profile}
            onClick={onClose}
            selected={profile.id === selectedProfileId}
          />
        ))
      )}
    </div>
  );
}
