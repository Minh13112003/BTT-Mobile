import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";
import { APP_API } from "@/services/api/constants";

type Tile = { label: string; categoryId: number; image: string };
type Appearance = { logo: string; customCategories: boolean; categories: Tile[]; banners: Tile[] };
const empty: Appearance = { logo: "", customCategories: false, categories: [], banners: [] };
export const appearanceImage = (image: string) => image.startsWith("/") ? APP_API.replace(/\/app$/, "") + image : image;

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
