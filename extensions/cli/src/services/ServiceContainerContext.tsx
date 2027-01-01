// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import React, { createContext, useContext } from "react";

import type { ServiceContainer } from "./ServiceContainer.js";

import { serviceContainer as defaultContainer } from "./index.js";

const ServiceContainerContext =
  createContext<ServiceContainer>(defaultContainer);

export function ServiceContainerProvider({
  children,
  container = defaultContainer,
}: {
  children: React.ReactNode;
  container?: ServiceContainer;
}) {
  return (
    <ServiceContainerContext.Provider value={container}>
      {children}
    </ServiceContainerContext.Provider>
  );
}

export function useServiceContainer() {
  return useContext(ServiceContainerContext);
}
