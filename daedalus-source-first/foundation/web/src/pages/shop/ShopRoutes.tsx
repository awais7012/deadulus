import { Route, Routes } from "react-router-dom";
import { ShopLayout } from "./ShopLayout";
import { ShopHome } from "./ShopHome";
import { ShopGridPage } from "./ShopGridPage";
import { ShopProductPage } from "./ShopProductPage";
import { ShopCartPage } from "./ShopCartPage";
import { ShopAboutPage } from "./ShopAboutPage";
import { ShopContactPage } from "./ShopContactPage";
import { ShopAdminPage } from "./ShopAdminPage";
import { ShopAdminCartPage } from "./ShopAdminCartPage";

export function ShopRoutes() {
  return (
    <Routes>
      <Route element={<ShopLayout />}>
        <Route index element={<ShopHome />} />
        <Route path="shop" element={<ShopGridPage />} />
        <Route path="product/:id" element={<ShopProductPage />} />
        <Route path="cart" element={<ShopCartPage />} />
        <Route path="about" element={<ShopAboutPage />} />
        <Route path="contact" element={<ShopContactPage />} />
        <Route path="admin" element={<ShopAdminPage />} />
        <Route path="admin/cart" element={<ShopAdminCartPage />} />
      </Route>
    </Routes>
  );
}
