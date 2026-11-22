// Type boundary between the model-authored presentation module and the controller-authored page.
import type { DashboardData } from "@/components/blocks/glassy-dashboard/glassy-dashboard";

export interface DashboardPresentation {
  workspaceName: string;
  titles: NonNullable<DashboardData["titles"]>;
}
