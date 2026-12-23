// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type React from "react";
import { useEffect } from "react";
import { HoverDiv, HoverTextDiv } from "./StyledComponents";

interface DragOverlayProps {
  show: boolean;
  setShow: (show: boolean) => void;
}

export const DragOverlay: React.FC<DragOverlayProps> = ({ show, setShow }) => {
  useEffect(() => {
    const overListener = (event: DragEvent) => {
      if (event.shiftKey) return;
      setShow(true);
    };
    window.addEventListener("dragover", overListener);

    let leaveTimeout: ReturnType<typeof setTimeout> | undefined;
    const leaveListener = (event: DragEvent) => {
      if (event.shiftKey) {
        setShow(false);
      } else {
        leaveTimeout = setTimeout(() => {
          setShow(false);
        }, 2000);
      }
    };
    window.addEventListener("dragleave", leaveListener);

    return () => {
      window.removeEventListener("dragover", overListener);
      window.removeEventListener("dragleave", leaveListener);
      clearTimeout(leaveTimeout);
    };
    // setShow は呼び出し側の useState setter で参照安定
  }, [setShow]);

  if (!show) return null;

  return (
    <>
      <HoverDiv />
      <HoverTextDiv>⇧を押して画像をドロップ</HoverTextDiv>
    </>
  );
};
