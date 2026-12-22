// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { RouterProvider, createMemoryRouter } from "react-router-dom";
import Layout from "./components/Layout";
import { MainEditorProvider } from "./components/mainInput/TipTapEditor/MainEditorProvider";
import { SubmenuContextProvidersProvider } from "./context/SubmenuContextProviders";
import { VscThemeProvider } from "./context/VscTheme";
import ParallelListeners from "./hooks/ParallelListeners";
import ChatConfigKeepAlive from "./pages/ChatConfigKeepAlive";
import { getConfigPanelInitialRoute } from "./pages/config/configPanelState";
import ErrorPage from "./pages/error";
import Chat from "./pages/gui";
import History from "./pages/history";
import Stats from "./pages/stats";
import ThemePage from "./styles/ThemePage";
import { ROUTES } from "./util/navigation";

const router = createMemoryRouter(
  [
    {
      path: ROUTES.HOME,
      element: <Layout />,
      errorElement: <ErrorPage />,
      children: [
        {
          path: "/index.html",
          element: <Chat />,
        },
        {
          element: <ChatConfigKeepAlive />,
          children: [
            { index: true, element: null },
            { path: "config", element: null },
          ],
        },
        {
          path: "/history",
          element: <History />,
        },
        {
          path: ROUTES.STATS,
          element: <Stats />,
        },
        {
          path: ROUTES.THEME,
          element: <ThemePage />,
        },
      ],
    },
  ],
  {
    // memory router は reload で初期状態に戻るため、
    // webview の一時キャッシュに保存した設定パネルの開閉状態から初期ルートを復元する
    initialEntries: [getConfigPanelInitialRoute()],
  },
);

/*
  ParallelListeners prevents entire app from rerendering on any change in the listeners,
  most of which interact with redux etc.
*/
function App() {
  return (
    <VscThemeProvider>
      <MainEditorProvider>
        <SubmenuContextProvidersProvider>
          <RouterProvider router={router} />
        </SubmenuContextProvidersProvider>
      </MainEditorProvider>
      <ParallelListeners />
    </VscThemeProvider>
  );
}

export default App;
