export interface RecordRow {
  id: number;
  title: string;
  description: string;
  category: string;
  revision: number;
  created_at: number;
  updated_at: number;
}

export interface AuthUser {
  id: number;
  email: string;
  role: "admin" | "member";
}

export interface SiteItem {
  title: string;
  description: string;
  category: string;
}

export interface Site {
  name: string;
  headline: string;
  description: string;
  collection: string;
  itemLabel: string;
  modules: string[];
  items: SiteItem[];
}

export interface RecordInput {
  title: string;
  description: string;
  category: string;
}
