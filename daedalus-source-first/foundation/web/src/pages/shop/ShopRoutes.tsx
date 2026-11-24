import { Route, Routes } from "react-router-dom";
import { ShopLayout } from "./ShopLayout";
import { ShopHome } from "./ShopHome";
import { ShopGridPage } from "./ShopGridPage";
import { ShopProductPage } from "./ShopProductPage";
import { ShopCartPage } from "./ShopCartPage";
import { ShopAdminCartPage } from "./ShopAdminCartPage";

export function ShopRoutes() {
  return (
    <Routes>
      <Route element={<ShopLayout />}>
        <Route index element={<ShopHome />} />
        <Route path="shop" element={<ShopGridPage />} />
        <Route path="product/:id" element={<ShopProductPage />} />
        <Route path="cart" element={<ShopCartPage />} />
        <Route path="admin/cart" element={<ShopAdminCartPage />} />
      </Route>
    </Routes>
  );
}
