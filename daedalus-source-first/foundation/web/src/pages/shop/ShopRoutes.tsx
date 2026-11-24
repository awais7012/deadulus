import { Route, Routes } from "react-router-dom";
import { ShopLayout } from "./ShopLayout";
import { ShopHome } from "./ShopHome";
import { ShopGridPage } from "./ShopGridPage";
import { ShopProductPage } from "./ShopProductPage";

export function ShopRoutes() {
  return (
    <Routes>
      <Route element={<ShopLayout />}>
        <Route index element={<ShopHome />} />
        <Route path="shop" element={<ShopGridPage />} />
        <Route path="product/:id" element={<ShopProductPage />} />
      </Route>
    </Routes>
  );
}
