import { createContext, useContext, type ReactNode } from "react";

export type Direction = "ltr" | "rtl";

const DirectionContext = createContext<Direction>("ltr");

function DirectionProvider({ dir = "ltr", children }: { dir?: Direction; children: ReactNode }) {
  return <DirectionContext.Provider value={dir}>{children}</DirectionContext.Provider>;
}

function useDirection(): Direction {
  return useContext(DirectionContext);
}

export { DirectionProvider, useDirection };
