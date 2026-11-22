export const presentation: DashboardPresentation = {
  workspaceName: "Studio Records",
  titles: {
    balance: "Category Breakdown",
    automationPanel: "Automation Summary",
    trendPanel: "Trend Analysis",
    metricsPanel: "Key Metrics",
    devicePanel: "Device Usage",
    activityPanel: "Activity Log",
    workPanel: "Current Work",
    snapshot: "Snapshot"
  }
};

export function DashboardIntro() {
  return <span className="gd-sr">Explore analytics for your studio records, including category breakdowns and activity logs.</span>;
}