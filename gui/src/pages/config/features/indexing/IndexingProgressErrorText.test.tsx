// File name: IndexingProgressErrorText.test.tsx
// © 2026 Schwarzemona All rights reserved.
import { configureStore } from "@reduxjs/toolkit";
import { fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { describe, expect, it } from "vitest";
import {
  configSlice,
  INITIAL_CONFIG_SLICE,
} from "../../../../redux/slices/configSlice";
import IndexingProgressErrorText from "./IndexingProgressErrorText";

function renderWithEmbedModel() {
  const store = configureStore({
    reducer: { config: configSlice.reducer },
    preloadedState: {
      config: {
        ...INITIAL_CONFIG_SLICE,
        config: {
          ...INITIAL_CONFIG_SLICE.config,
          selectedModelByRole: {
            ...INITIAL_CONFIG_SLICE.config.selectedModelByRole,
            embed: {
              title: "embed-model",
              provider: "test",
              model: "embed-model",
              underlyingProviderName: "test",
            },
          },
        },
      },
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({ serializableCheck: false }),
  });
  return render(
    <Provider store={store}>
      <IndexingProgressErrorText
        update={{
          desc: "完了",
          progress: 1,
          status: "done",
          warnings: ["警告の本文です"],
        }}
      />
    </Provider>,
  );
}

describe("IndexingProgressErrorText", () => {
  it("警告の件数を日本語で表示し、本文が最初から見える", () => {
    renderWithEmbedModel();

    expect(
      screen.getByText("索引作成中に警告が1件あります"),
    ).toBeInTheDocument();
    expect(screen.getByText(/警告の本文です/)).toBeInTheDocument();
  });

  it("見出しのクリックで本文を開閉できる", () => {
    renderWithEmbedModel();

    const toggle = screen.getByRole("button", {
      name: /索引作成中に警告が1件あります/,
    });
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText(/警告の本文です/)).not.toBeInTheDocument();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(/警告の本文です/)).toBeInTheDocument();
  });
});
