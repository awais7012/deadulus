export const presentation: DashboardPresentation = {
  workspaceName: "Studio Brand",
  titles: {
    balance: "Category Breakdown",
    automationPanel: "Automation Progress",
    trendPanel: "Trend Analysis",
    metricsPanel: "Key Metrics",
    devicePanel: "Device Usage",
    activityPanel: "Activity Log",
    workPanel: "Work Status",
    snapshot: "Current Snapshot"
  }
};

export function DashboardIntro() {
  return <span className="gd-sr">Explore analytics for your studio records, including category breakdowns and CSV export.</span>;
}