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
  phoneTop,
  postIts,
  children,
}: {
  sidebar: React.ReactNode;
  /** Shown above the calendar on phones and tablets only (today's affirmation). */
  phoneTop?: React.ReactNode;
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
          that order) down a scrolling page; 1024px+ (lg) puts them side by side. */}
      <div className="flex flex-col gap-4 px-3 pb-4 lg:min-h-0 lg:flex-1 lg:flex-row lg:gap-6 lg:px-6 lg:pb-6">
        {!sidebarHidden && phoneTop && (
          // Its own customizing group, so the card's hide button still shows here.
          <div className="group order-0 pt-4 lg:hidden" data-customizing={isCustomizing ? "true" : "false"}>
            {phoneTop}
          </div>
        )}
        {!sidebarHidden && (
          <div data-tour="sidebar" data-background-scroll className="order-3 pt-2 lg:order-none lg:w-58 lg:shrink-0 lg:overflow-y-auto lg:px-3 lg:pt-4">
            {sidebar}
          </div>
        )}

        <div className="order-1 flex flex-col pt-2 lg:order-none lg:min-h-0 lg:flex-1 lg:pt-8">{children}</div>

        <div data-tour="post-its" className="order-2 lg:order-none lg:w-72 lg:shrink-0 lg:overflow-hidden lg:pt-4">
          {postIts}
        </div>
      </div>
    </DashboardCustomizationContext.Provider>
  );
}
