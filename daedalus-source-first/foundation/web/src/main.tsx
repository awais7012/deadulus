import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { App } from "@/App";
import { CartProvider } from "@/lib/cart";
import { routerBase } from "@/lib/router-base";
import "@/styles.css";

const container = document.getElementById("root");
if (!container) throw new Error("Root element not found");

createRoot(container).render(
  <StrictMode>
    <BrowserRouter basename={routerBase()}>
      <CartProvider>
        <App />
      </CartProvider>
      <Toaster richColors position="top-right" />
    </BrowserRouter>
  </StrictMode>,
);
