// File name: ContextStatus.test.tsx
// © 2026 Schwarzemona All rights reserved.
import {
  combineReducers,
  configureStore,
  type UnknownAction,
} from "@reduxjs/toolkit";
import { act, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { describe, expect, it } from "vitest";
import {
  configSlice,
  INITIAL_CONFIG_SLICE,
  type ConfigState,
} from "../../redux/slices/configSlice";
import sessionReducer, {
  setContextPercentage,
  setIsPruned,
} from "../../redux/slices/sessionSlice";
import ContextStatus from "./ContextStatus";

const TEST_SET_CHAT_MODEL = "test/setChatModel";

function chatModel(model: string) {
  return {
    title: model,
    provider: "test",
    model,
    underlyingProviderName: "test",
  };
}

function createTestStore(initialChatModel: string) {
  const baseConfigReducer = configSlice.reducer;

  const configReducer = (
    state: ConfigState = {
      ...INITIAL_CONFIG_SLICE,
      config: {
        ...INITIAL_CONFIG_SLICE.config,
        selectedModelByRole: {
          ...INITIAL_CONFIG_SLICE.config.selectedModelByRole,
          chat: chatModel(initialChatModel),
        },
      },
    },
    action: UnknownAction,
  ): ConfigState => {
    if (action.type === TEST_SET_CHAT_MODEL) {
      return {
        ...state,
        config: {
          ...state.config,
          selectedModelByRole: {
            ...state.config.selectedModelByRole,
            chat: chatModel(action.payload as string),
          },
        },
      };
    }
    return baseConfigReducer(state, action);
  };

  return configureStore({
    reducer: combineReducers({
      session: sessionReducer,
      config: configReducer,
    }),
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({ serializableCheck: false }),
  });
}

type TestStore = ReturnType<typeof createTestStore>;

function renderWithContext(store: TestStore) {
  return render(
    <Provider store={store}>
      <ContextStatus />
    </Provider>,
  );
}

function getBarFill(container: HTMLElement) {
  return container.querySelector<HTMLElement>(
    '[data-testid="context-usage-bar"] > div',
  );
}

describe("ContextStatus", () => {
  it("送信前でもバーと%が表示される", () => {
    const store = createTestStore("model-a");
    const { container } = renderWithContext(store);

    expect(screen.getByText("0%")).toBeInTheDocument();
    expect(
      container.querySelector('[data-testid="context-usage-bar"]'),
    ).toBeInTheDocument();
    expect(getBarFill(container)?.style.height).toBe("0%");
  });

  it("低い使用率でも常時表示される", () => {
    const store = createTestStore("model-a");
    store.dispatch(setContextPercentage(0.12));

    const { container } = renderWithContext(store);

    expect(screen.getByText("12%")).toBeInTheDocument();
    expect(getBarFill(container)?.style.height).toBe("12%");
  });

  it("使用率に応じたバーの高さと%を表示する", () => {
    const store = createTestStore("model-a");
    store.dispatch(setContextPercentage(0.834));

    const { container } = renderWithContext(store);

    expect(screen.getByText("83%")).toBeInTheDocument();
    expect(getBarFill(container)?.style.height).toBe("83%");
  });

  it("圧縮済み(pruned)の場合はエラー色で表示する", () => {
    const store = createTestStore("model-a");
    store.dispatch(setContextPercentage(0.8));
    store.dispatch(setIsPruned(true));

    const { container } = renderWithContext(store);

    const fill = getBarFill(container);
    expect(fill).not.toBeNull();
    expect(fill?.className).toContain("bg-error");
    expect(screen.getByText("80%")).toBeInTheDocument();
  });

  it("計算根拠付きの使用率も表示できる", () => {
    const store = createTestStore("model-a");
    store.dispatch(
      setContextPercentage({
        percentage: 0.07,
        inputTokens: 8960,
        availableTokens: 128000,
      }),
    );

    renderWithContext(store);

    expect(screen.getByText("7%")).toBeInTheDocument();
    expect(store.getState().session.contextUsage).toEqual({
      inputTokens: 8960,
      availableTokens: 128000,
    });
  });

  it("モデル変更直後は空のバーとして表示し続ける", () => {
    const store = createTestStore("model-a");
    store.dispatch(setContextPercentage(0.75));

    const { container } = renderWithContext(store);
    expect(screen.getByText("75%")).toBeInTheDocument();

    act(() => {
      store.dispatch({ type: TEST_SET_CHAT_MODEL, payload: "model-b" });
    });

    expect(screen.queryByText("75%")).not.toBeInTheDocument();
    expect(screen.getByText("0%")).toBeInTheDocument();
    expect(
      container.querySelector('[data-testid="context-usage-bar"]'),
    ).toBeInTheDocument();
    expect(getBarFill(container)?.style.height).toBe("0%");
  });
});
