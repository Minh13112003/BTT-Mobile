import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";
import { APP_API } from "@/services/api/constants";

export type ManualTour = { tourKey?: string; image?: string; name: string; code: string; link: string; enabled: boolean };
export type AppearanceTile = { label: string; categoryId: number; image: string; sourceMode?: string; tours?: ManualTour[] };
type Tile = AppearanceTile;
type Appearance = { logo: string; customCategories: boolean; categories: Tile[]; banners: Tile[] };
const empty: Appearance = { logo: "", customCategories: false, categories: [], banners: [] };
export const appearanceImage = (image: string) => image.startsWith("/") ? APP_API.replace(/\/app$/, "") + image : image;

const builtInImages: Record<string, number> = {
  "builtin:tour_year_2026.png": require("@/assets/images/tour_year_2026.png"),
  "builtin:tour_cao_cap.png": require("@/assets/images/tour_cao_cap.png"),
  "builtin:tour_mice.png": require("@/assets/images/tour_mice.png"),
  "builtin:tour_mua_thu_dong.webp": require("@/assets/images/tour_mua_thu_dong.webp"),
  "builtin:tour_du_lich_xanh.png": require("@/assets/images/tour_du_lich_xanh.png"),
  "builtin:tour_doc_la.webp": require("@/assets/images/tour_doc_la.webp"),
};
export const appearanceSource = (image: string) => builtInImages[image] ?? { uri: appearanceImage(image) };

export function useMobileAppearance() {
  const [appearance, setAppearance] = useState<Appearance>(empty);
  const refresh = useCallback(async () => {
    try {
      const res = await fetch(APP_API + "/appearance");
      if (!res.ok) return;
      const config = await res.json() as Appearance;
      if (Array.isArray(config.categories) && Array.isArray(config.banners)) setAppearance(config);
    } catch { /* Keep the last successful configuration during network interruptions. */ }
  }, []);
  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));
  useEffect(() => {
    const subscription = AppState.addEventListener("change", state => { if (state === "active") void refresh(); });
    return () => subscription.remove();
  }, [refresh]);
  return { appearance, refresh };
}
