// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { use, useLayoutEffect, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { Input, SecondaryButton } from "..";
import { IdeMessengerContext } from "../../context/IdeMessenger";
import { setDialogMessage, setShowDialog } from "../../redux/slices/uiSlice";

function AddRuleDialog({ mode }: { mode: "workspace" | "global" }) {
  const dispatch = useDispatch();
  const ideMessenger = use(IdeMessengerContext);
  const [name, setName] = useState("new-rule");
  const [error, setError] = useState<string | undefined>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useLayoutEffect(() => {
    // focus on input after a short delay
    const timer = setTimeout(() => {
      if (inputRef.current) {
        inputRef.current.focus();
      }
    }, 100);
    return () => {
      clearTimeout(timer);
    };
  }, []);

  const closeDialog = () => {
    dispatch(setShowDialog(false));
    dispatch(setDialogMessage(undefined));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("ルール名を入力してください");
      return;
    }
    setError(undefined);
    setIsSubmitting(true);
    try {
      if (mode === "global") {
        ideMessenger.post("config/addGlobalRule", {
          baseFilename: trimmed,
        });
      } else {
        ideMessenger.post("config/addLocalWorkspaceBlock", {
          blockType: "rules",
          baseFilename: trimmed,
        });
      }
      closeDialog();
    } catch (_err) {
      setIsSubmitting(false);
      setError("ルールファイルの作成に失敗しました");
    }
  };

  const title =
    mode === "global"
      ? "グローバルのルールを追加"
      : "ワークスペースのルールを追加";

  return (
    <div className="px-2 pt-4 sm:px-4">
      <div>
        <h1 className="mb-0">{title}</h1>
        <p className="m-0 mt-2 p-0 text-stone-500">
          新しいルールファイルの名前を選択してください。
        </p>
        <form onSubmit={handleSubmit} className="mt-3 flex flex-col gap-2">
          <label className="flex w-full flex-col gap-1">
            <span>ルール名</span>
            <Input
              ref={inputRef}
              type="text"
              placeholder="ex: api-guidelines"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
              }}
            />
          </label>
          {error !== undefined && error !== "" && (
            <p className="text-red-500">{error}</p>
          )}
          <div className="mt-2 flex flex-row justify-end gap-2">
            <SecondaryButton
              className="min-w-16"
              disabled={isSubmitting}
              type="submit"
            >
              作成
            </SecondaryButton>
            <SecondaryButton
              type="button"
              className="min-w-16"
              onClick={closeDialog}
            >
              キャンセル
            </SecondaryButton>
          </div>
        </form>
      </div>
    </div>
  );
}

export default AddRuleDialog;
