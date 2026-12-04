"use client";

import { createContext, useContext, useState } from "react";

type DashboardCustomization = {
  isCustomizing: boolean;
  toggleCustomizing: () => void;
  sidebarHidden: boolean;
  hideSidebar: () => void;
  showSidebar: () => void;
};

const DashboardCustomizationContext = createContext<DashboardCustomization | null>(null);

export function useDashboardCustomization() {
  const context = useContext(DashboardCustomizationContext);
  if (!context) {
    throw new Error("useDashboardCustomization must be used within DashboardShell");
  }
  return context;
}

export function DashboardShell({
  sidebar,
  postIts,
  children,
}: {
  sidebar: React.ReactNode;
  postIts: React.ReactNode;
  children: React.ReactNode;
}) {
  const [sidebarHidden, setSidebarHidden] = useState(false);
  const [isCustomizing, setIsCustomizing] = useState(false);

  return (
    <DashboardCustomizationContext.Provider
      value={{
        isCustomizing,
        toggleCustomizing: () => setIsCustomizing((value) => !value),
        sidebarHidden,
        hideSidebar: () => setSidebarHidden(true),
        showSidebar: () => setSidebarHidden(false),
      }}
    >
      {/* Phones and tablets stack the calendar, post-its and sidebar (in
          that order) down a scrolling page; 1280px+ (xl) puts them side by side. */}
      <div className="flex flex-col gap-4 px-3 pb-4 xl:min-h-0 xl:flex-1 xl:flex-row xl:gap-6 xl:px-6 xl:pb-6">
        {!sidebarHidden && (
          <div data-tour="sidebar" className="order-3 pt-2 xl:order-none xl:w-52 xl:shrink-0 xl:overflow-y-auto xl:pt-4">
            {sidebar}
          </div>
        )}

        <div className="order-1 flex flex-col pt-2 xl:order-none xl:min-h-0 xl:flex-1 xl:pt-8">{children}</div>

        <div data-tour="post-its" className="order-2 xl:order-none xl:w-72 xl:shrink-0 xl:overflow-hidden xl:pt-4">
          {postIts}
        </div>
      </div>
    </DashboardCustomizationContext.Provider>
  );
}
