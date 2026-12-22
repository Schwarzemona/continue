// File name: MermaidBlock.test.tsx
// © 2026 Schwarzemona All rights reserved.
import { fireEvent, render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const panzoomInstances: {
  destroy: ReturnType<typeof vi.fn>;
  zoomIn: ReturnType<typeof vi.fn>;
  zoomOut: ReturnType<typeof vi.fn>;
  reset: ReturnType<typeof vi.fn>;
  zoomWithWheel: ReturnType<typeof vi.fn>;
}[] = [];
const zoomWithWheel = vi.fn();
const destroy = vi.fn();

vi.mock("@panzoom/panzoom", () => ({
  default: vi.fn(() => {
    const instance = {
      destroy,
      zoomIn: vi.fn(),
      zoomOut: vi.fn(),
      reset: vi.fn(),
      zoomWithWheel,
    };
    panzoomInstances.push(instance);
    return instance;
  }),
}));

vi.mock("mermaid", () => ({
  default: {
    initialize: vi.fn(),
    parse: vi.fn(async () => undefined),
    render: vi.fn(async () => ({ svg: "<svg></svg>" })),
  },
}));

import MermaidDiagram from "./MermaidBlock";

/** 500ms の debounce を経て Panzoom が生成されるのを待つ */
async function waitForPanzoomCount(count: number) {
  await waitFor(
    () => {
      expect(panzoomInstances).toHaveLength(count);
    },
    { timeout: 3000 },
  );
}

describe("MermaidDiagram listener cleanup", () => {
  beforeEach(() => {
    panzoomInstances.length = 0;
    destroy.mockClear();
    zoomWithWheel.mockClear();
  });

  it("should destroy the previous Panzoom when re-rendering a new diagram", async () => {
    const { rerender } = render(<MermaidDiagram code="graph TD;" />);
    await waitForPanzoomCount(1);

    rerender(<MermaidDiagram code="graph LR;" />);
    await waitForPanzoomCount(2);

    // 再描画ごとに Panzoom だけ増えて listener が残り続ける回帰を防ぐ
    expect(destroy).toHaveBeenCalledTimes(1);
  });

  it("should stop calling the old panzoom on wheel events after re-render", async () => {
    const { container, rerender } = render(<MermaidDiagram code="graph TD;" />);
    await waitForPanzoomCount(1);

    const panzoomHost = container.querySelector(".mermaid");
    if (!panzoomHost) {
      throw new Error("mermaid container not found");
    }

    fireEvent.wheel(panzoomHost, { shiftKey: true });
    expect(zoomWithWheel).toHaveBeenCalledTimes(1);

    rerender(<MermaidDiagram code="graph LR;" />);
    await waitForPanzoomCount(2);

    // 前回の wheel listener が解除されていなければ 3 回目以降が呼ばれる
    fireEvent.wheel(panzoomHost, { shiftKey: true });
    expect(zoomWithWheel).toHaveBeenCalledTimes(2);
  });

  it("should remove wheel listeners and destroy panzoom on unmount", async () => {
    const { container, unmount } = render(<MermaidDiagram code="graph TD;" />);
    await waitForPanzoomCount(1);

    const panzoomHost = container.querySelector(".mermaid");
    if (!panzoomHost) {
      throw new Error("mermaid container not found");
    }

    unmount();
    expect(destroy).toHaveBeenCalledTimes(1);

    fireEvent.wheel(panzoomHost, { shiftKey: true });
    expect(zoomWithWheel).not.toHaveBeenCalled();
  });
});
