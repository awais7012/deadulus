import type { DashboardPresentation } from "@/lib/dashboard-presentation";

export const presentation: DashboardPresentation = {
  workspaceName: "Studio Records",
  titles: {
    balance: "Catalogue Value",
    automationPanel: "Category Breakdowns",
    trendPanel: "Trend Analysis",
    metricsPanel: "Key Metrics",
    devicePanel: "Device Usage",
    activityPanel: "Activity Log",
    workPanel: "Work Items",
    snapshot: "Snapshot"
  }
};

export function DashboardIntro() {
  return <span className="gd-sr">Explore analytics for your studio records, including category breakdowns and CSV export.</span>;
}
