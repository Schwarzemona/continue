// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { Box, Text } from "ink";
import React from "react";

import type {
  ApiClientServiceState,
  AuthServiceState,
  ConfigServiceState,
  MCPServiceState,
  ModelServiceState,
} from "../services/types.js";

import { defaultBoxStyles } from "./styles.js";

interface ServiceDebuggerProps {
  services: {
    auth?: AuthServiceState;
    config?: ConfigServiceState;
    model?: ModelServiceState;
    mcp?: MCPServiceState;
    apiClient?: ApiClientServiceState;
  };
  loading: boolean;
  error: unknown;
  allReady: boolean;
  servicesLoading: boolean;
  servicesError: unknown;
}

// 各サービス状態は共通の形を持たないため、デバッグ表示で読むフィールドだけを
// optional として並べた弱い型で受ける。error はどの状態型にも無いが、
// 将来の状態形に備えた防御として unknown で保持する。
interface ServiceDebugState {
  error?: unknown;
  authConfig?: { email?: string } | null;
  config?: ConfigServiceState["config"];
  model?: ModelServiceState["model"];
  mcpService?: MCPServiceState["mcpService"];
  tools?: MCPServiceState["tools"];
  apiClient?: ApiClientServiceState["apiClient"];
}

const hasErrorValue = (error: unknown): boolean =>
  error !== undefined &&
  error !== null &&
  error !== "" &&
  error !== false &&
  error !== 0 &&
  !Number.isNaN(error);

const ServiceDebugger: React.FC<ServiceDebuggerProps> = ({
  services,
  loading,
  error,
  allReady,
  servicesLoading,
  servicesError,
}) => {
  const getServiceStatus = (
    serviceName: string,
    service: ServiceDebugState | undefined,
  ) => {
    if (service === undefined) return "❌ Not loaded";
    if (hasErrorValue(service.error))
      return `❌ Error: ${String(service.error)}`;
    return "✅ Ready";
  };

  const getServiceDetails = (
    serviceName: string,
    service: ServiceDebugState | undefined,
  ) => {
    switch (serviceName) {
      case "auth":
        return service?.authConfig !== undefined && service.authConfig !== null
          ? `User: ${(service.authConfig.email ?? "") !== "" ? service.authConfig.email : "unknown"}`
          : "No auth config";
      case "config":
        return service?.config !== undefined && service.config !== null
          ? `Config: ${service.config.name}`
          : "No config";
      case "model":
        return service?.model !== undefined && service.model !== null
          ? `Model: ${service.model.name}`
          : "No model";
      case "mcp":
        return service?.mcpService !== undefined && service.mcpService !== null
          ? `Tools: ${service.tools?.length ?? 0}`
          : "No MCP service";
      case "apiClient":
        return service?.apiClient !== undefined && service.apiClient !== null
          ? "API client ready"
          : "No API client";
      default:
        return "";
    }
  };

  return (
    <Box {...defaultBoxStyles("cyan")}>
      <Text bold color="cyan">
        🔧 Service Debug Info
      </Text>
      <Text> </Text>

      <Text color="yellow">Overall Status:</Text>
      <Text>Loading: {loading ? "🟡 Yes" : "✅ No"}</Text>
      <Text>All Ready: {allReady ? "✅ Yes" : "❌ No"}</Text>
      <Text>Services Loading: {servicesLoading ? "🟡 Yes" : "✅ No"}</Text>

      {hasErrorValue(error) && <Text color="red">Error: {String(error)}</Text>}

      {hasErrorValue(servicesError) && (
        <Text color="red">Services Error: {String(servicesError)}</Text>
      )}

      <Text> </Text>
      <Text color="yellow">Individual Services:</Text>

      {["auth", "config", "model", "mcp", "apiClient"].map((serviceName) => {
        const service = services[serviceName as keyof typeof services];
        const status = getServiceStatus(serviceName, service);
        const details = getServiceDetails(serviceName, service);

        return (
          <Box key={serviceName} flexDirection="column" marginLeft={2}>
            <Text>
              <Text color="white">{serviceName}:</Text> {status}
            </Text>
            {details && (
              <Box marginLeft={2}>
                <Text color="gray">{details}</Text>
              </Box>
            )}
          </Box>
        );
      })}

      <Text> </Text>
      <Text color="yellow">Intro Message Conditions:</Text>
      <Text>Services ready: {allReady ? "✅" : "❌"}</Text>
      <Text>Has config: {services.config?.config ? "✅" : "❌"}</Text>
      <Text>Has model: {services.model?.model ? "✅" : "❌"}</Text>
      <Text>Has MCP service: {services.mcp?.mcpService ? "✅" : "❌"}</Text>

      <Text> </Text>
      <Text color="gray" italic>
        Comment out this component when debugging is complete
      </Text>
    </Box>
  );
};

export { ServiceDebugger };
