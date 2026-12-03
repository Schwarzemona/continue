// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { useContext, useEffect, useState } from "react";
import { IdeMessengerContext } from "../context/IdeMessenger";
import { isJetBrains } from "../util";

export default function useIsOSREnabled() {
  const [isOSREnabled, setIsOSREnabled] = useState(false);
  const ideMessenger = useContext(IdeMessengerContext);

  useEffect(() => {
    if (isJetBrains()) {
      void (async () => {
        await ideMessenger
          .request("jetbrains/isOSREnabled", undefined)
          .then((result) => {
            if (result.status === "success") {
              setIsOSREnabled(result.content);
            }
          });
      })();
    }
  }, [ideMessenger]);

  return isOSREnabled;
}
