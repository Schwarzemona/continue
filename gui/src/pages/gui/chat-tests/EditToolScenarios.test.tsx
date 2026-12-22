// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { BuiltInToolNames } from "core/tools/builtIn";
import { updateConfig } from "../../../redux/slices/configSlice";
import { renderWithProviders } from "../../../util/test/render";
import { Chat } from "../Chat";

import { waitFor } from "@testing-library/dom";
import { act } from "@testing-library/react";
import type { ChatMessage } from "core";
import { setInactive } from "../../../redux/slices/sessionSlice";
import { setToolPolicy } from "../../../redux/slices/uiSlice";
import {
  getElementByTestId,
  getElementByText,
  sendInputWithMockedResponse,
  verifyNotPresentByTestId,
} from "../../../util/test/utils";

const EDIT_WORKSPACE_DIR = "file:///workspace";
const EDIT_FILEPATH = "test.txt";
const EDIT_FILE_URI = `${EDIT_WORKSPACE_DIR}/${EDIT_FILEPATH}`;
const EDIT_CHANGES = "New content";
const EDIT_TOOL_CALL_ID = "known-id";
const EDIT_MESSAGES: ChatMessage[] = [
  {
    role: "assistant",
    content: "I'll edit the file for you.",
  },
  {
    role: "assistant",
    content: "",
    toolCalls: [
      {
        id: EDIT_TOOL_CALL_ID,
        function: {
          name: BuiltInToolNames.EditExistingFile,
          arguments: JSON.stringify({
            filepath: EDIT_FILEPATH,
            changes: EDIT_CHANGES,
          }),
        },
      },
    ],
  },
];

const POST_EDIT_RESPONSE = "Edit applied successfully";
beforeEach(async () => {
  vi.clearAllMocks();
  // Clear any persisted state to ensure test isolation
  localStorage.clear();
  sessionStorage.clear();

  // Add a small delay to ensure cleanup is complete
  await new Promise((resolve) => setTimeout(resolve, 50));
});

test(
  "Edit run with ask first policy and no auto apply",
  { timeout: 15000 },
  async () => {
    // Setup
    const { ideMessenger, store, user } = await renderWithProviders(<Chat />);

    // Reset mocks to ensure clean state
    ideMessenger.resetMocks();

    // Reset streaming state to prevent test interference
    store.dispatch(setInactive());

    // 手動承認を明示する(既定は自動承認のため、承認/却下ボタンを出すには
    // 明示的な allowedWithPermission 設定が必要)
    store.dispatch(
      setToolPolicy({
        toolName: BuiltInToolNames.EditExistingFile,
        policy: "allowedWithPermission",
      }),
    );

    ideMessenger.responses["getWorkspaceDirs"] = [EDIT_WORKSPACE_DIR];
    // Provide empty open files to avoid MockIdeMessenger throwing on getOpenFiles
    ideMessenger.responses["getOpenFiles"] = [];
    ideMessenger.responses["tools/evaluatePolicy"] = {
      policy: "allowedWithPermission",
    };

    // Mock context/getSymbolsForFiles to prevent errors during streaming
    ideMessenger.responses["context/getSymbolsForFiles"] = {};

    const messengerPostSpy = vi.spyOn(ideMessenger, "post");
    const messengerRequestSpy = vi.spyOn(ideMessenger, "request");

    // Instead of using addAndSelectMockLlm (which relies on events that might be failing),
    // directly dispatch the config update to set the selected model
    const currentConfig = store.getState().config.config;
    store.dispatch(
      updateConfig({
        ...currentConfig,
        selectedModelByRole: {
          ...currentConfig.selectedModelByRole,
          chat: {
            model: "mock",
            provider: "mock",
            title: "Mock LLM",
            underlyingProviderName: "mock",
          },
        },
        modelsByRole: {
          ...currentConfig.modelsByRole,
          chat: [
            ...(currentConfig.modelsByRole.chat || []),
            {
              model: "mock",
              provider: "mock",
              title: "Mock LLM",
              underlyingProviderName: "mock",
            },
          ],
        },
      }),
    );

    // Send the input that will respond with an edit tool call
    await sendInputWithMockedResponse(
      ideMessenger,
      "Edit this file",
      EDIT_MESSAGES,
    );

    // Wait for streaming to complete and tool calls to be set to generated
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 1000));
    });

    // Toggle the codeblock and make sure the changes show
    const toggleCodeblockChevron = await getElementByTestId("toggle-codeblock");

    await user.click(toggleCodeblockChevron);
    await getElementByText(EDIT_CHANGES);

    // Tool call, check that applyToFile was called for edit
    await waitFor(() => {
      expect(messengerRequestSpy).toHaveBeenCalledWith("applyToFile", {
        streamId: expect.any(String),
        filepath: EDIT_FILE_URI,
        text: EDIT_CHANGES,
        toolCallId: EDIT_TOOL_CALL_ID,
      });
    });

    // Extract stream ID and initiate mock streaming
    const streamId = messengerRequestSpy.mock.calls.find(
      (call) => call[0] === "applyToFile",
    )?.[1]?.streamId;
    expect(streamId).toBeDefined();

    ideMessenger.mockMessageToWebview("updateApplyState", {
      status: "streaming",
      streamId,
      toolCallId: EDIT_TOOL_CALL_ID,
      filepath: EDIT_FILE_URI,
    });

    // Mid stream, should show applying in notch
    await getElementByTestId("notch-applying-text");
    await getElementByTestId("notch-applying-cancel-button");

    // Close the stream
    ideMessenger.mockMessageToWebview("updateApplyState", {
      status: "done",
      streamId,
      toolCallId: EDIT_TOOL_CALL_ID,
      filepath: EDIT_FILE_URI,
    });

    // Verify accept/reject buttons are present
    const acceptButton = await getElementByTestId("edit-accept-button");
    await getElementByTestId("edit-reject-button");

    // Set the chat response text before accepting changes
    ideMessenger.setChatResponseText(POST_EDIT_RESPONSE);

    // Accept the changes, which should trigger a response after the tool call
    await user.click(acceptButton);

    expect(messengerPostSpy).toHaveBeenCalledWith("acceptDiff", {
      streamId,
      filepath: EDIT_FILE_URI,
    });

    // Close the stream - this should trigger the streaming response
    ideMessenger.mockMessageToWebview("updateApplyState", {
      status: "closed",
      streamId,
      toolCallId: EDIT_TOOL_CALL_ID,
      filepath: EDIT_FILE_URI,
    });

    // Allow time for the auto-streaming to complete
    await new Promise((resolve) => setTimeout(resolve, 1000));

    await verifyNotPresentByTestId("edit-accept-button");
    await verifyNotPresentByTestId("edit-reject-button");

    // Try to manually trigger the streaming by checking if the response is set
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 500));
    });

    // TODO: Fix this test - the POST_EDIT_RESPONSE is not being displayed
    // await waitFor(() => getElementByText(POST_EDIT_RESPONSE), {
    //   timeout: 8000,
    // });
  },
);

test(
  "Edit run with auto-approve policy: no accept/reject buttons and diff is auto-accepted",
  { timeout: 15000 },
  async () => {
    // Setup
    const { ideMessenger, store } = await renderWithProviders(<Chat />);

    // Reset mocks to ensure clean state
    ideMessenger.resetMocks();

    // Reset streaming state to prevent test interference
    store.dispatch(setInactive());

    // toolSettings は空のまま(既定)。edit_existing_file の defaultToolPolicy は
    // allowedWithoutPermission であり、自動承認として扱われる。
    ideMessenger.responses["getWorkspaceDirs"] = [EDIT_WORKSPACE_DIR];
    ideMessenger.responses["getOpenFiles"] = [];
    ideMessenger.responses["context/getSymbolsForFiles"] = {};

    const messengerPostSpy = vi.spyOn(ideMessenger, "post");
    const messengerRequestSpy = vi.spyOn(ideMessenger, "request");

    const currentConfig = store.getState().config.config;
    store.dispatch(
      updateConfig({
        ...currentConfig,
        selectedModelByRole: {
          ...currentConfig.selectedModelByRole,
          chat: {
            model: "mock",
            provider: "mock",
            title: "Mock LLM",
            underlyingProviderName: "mock",
          },
        },
        modelsByRole: {
          ...currentConfig.modelsByRole,
          chat: [
            ...(currentConfig.modelsByRole.chat || []),
            {
              model: "mock",
              provider: "mock",
              title: "Mock LLM",
              underlyingProviderName: "mock",
            },
          ],
        },
      }),
    );

    await sendInputWithMockedResponse(
      ideMessenger,
      "Edit this file",
      EDIT_MESSAGES,
    );

    // Wait for streaming to complete and applyToFile to be called
    await waitFor(() => {
      expect(messengerRequestSpy).toHaveBeenCalledWith("applyToFile", {
        streamId: expect.any(String),
        filepath: EDIT_FILE_URI,
        text: EDIT_CHANGES,
        toolCallId: EDIT_TOOL_CALL_ID,
      });
    });

    const streamId = messengerRequestSpy.mock.calls.find(
      (call) => call[0] === "applyToFile",
    )?.[1]?.streamId;
    expect(streamId).toBeDefined();

    ideMessenger.mockMessageToWebview("updateApplyState", {
      status: "streaming",
      streamId,
      toolCallId: EDIT_TOOL_CALL_ID,
      filepath: EDIT_FILE_URI,
    });

    ideMessenger.mockMessageToWebview("updateApplyState", {
      status: "done",
      streamId,
      toolCallId: EDIT_TOOL_CALL_ID,
      filepath: EDIT_FILE_URI,
    });

    // 自動承認では acceptDiff が自動送信され、承認/却下ボタンは表示されない
    await waitFor(() => {
      expect(messengerPostSpy).toHaveBeenCalledWith("acceptDiff", {
        streamId,
        filepath: EDIT_FILE_URI,
      });
    });
    await verifyNotPresentByTestId("edit-accept-button");
    await verifyNotPresentByTestId("edit-reject-button");

    ideMessenger.mockMessageToWebview("updateApplyState", {
      status: "closed",
      streamId,
      toolCallId: EDIT_TOOL_CALL_ID,
      filepath: EDIT_FILE_URI,
    });

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 500));
    });

    await verifyNotPresentByTestId("edit-accept-button");
    await verifyNotPresentByTestId("edit-reject-button");
  },
);
