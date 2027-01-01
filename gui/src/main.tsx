// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import React from "react";
import ReactDOM from "react-dom/client";
import { Provider } from "react-redux";
import { PersistGate } from "redux-persist/integration/react";
import App from "./App";
import "./index.css";
import { persistor, store } from "./redux/store";

// 永続化状態の復元が終わるまでの表示。空白のままだと
// 読み込み中なのか壊れているのか分からないため、最初から出す。
function LoadingIndicator() {
  return (
    <div
      role="status"
      aria-label="Continueを読み込み中"
      className="text-description flex h-full items-center justify-center gap-2 text-[13px]"
    >
      <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
      <span>Continueを読み込み中…</span>
    </div>
  );
}

(() => {
  const container = document.getElementById("root") as HTMLElement;

  // Create React root
  const root = ReactDOM.createRoot(container);

  root.render(
    <React.StrictMode>
      <Provider store={store}>
        <PersistGate loading={<LoadingIndicator />} persistor={persistor}>
          <App />
        </PersistGate>
      </Provider>
    </React.StrictMode>,
  );
})();
