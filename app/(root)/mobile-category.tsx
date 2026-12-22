import { useEffect, useMemo, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ActivityIndicator, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { TourCard } from "@/components/tour/TourCard";
import { getToursByCategoryMapped, getTourItemMapped, resolveCategoryHashByName, TourItem } from "@/services/tour";
import { useTheme } from "@/context/Theme_Context";
import { getPalette } from "@/constants/theme";
import { MODE_TOUR_TYPE, type SearchMode } from "@/constants/tourFilters";
import type { ManualTour } from "@/hooks/useMobileAppearance";
import * as WebBrowser from "expo-web-browser";
import { Ionicons } from "@expo/vector-icons";
import ZaloFloatingButton from "@/components/ZaloFloatingButton";

export default function MobileCategory() {
  const { categoryId, label, sourceMode, tours } = useLocalSearchParams<{ categoryId: string; label: string; sourceMode?: string; tours?: string }>();
  const manualTours = useMemo(() => {
    try {
      const parsed = JSON.parse(tours ?? "[]") as ManualTour[];
      return Array.isArray(parsed) ? parsed.filter(t => t.enabled && (t.tourKey ||
        (typeof t.link === "string" && /^https:\/\/(?:www\.)?benthanhtourist\.com\/tour\/[^/?#]+(?:[/?#].*)?$/i.test(t.link)))) : [];
    } catch { return []; }
  }, [tours]);
  const [selectedTours, setSelectedTours] = useState<Record<string, TourItem>>({});
  useEffect(() => {
    let active = true;
    setSelectedTours({});
    async function fetchDetails() {
      const keys = [...new Set(manualTours.flatMap(t => t.tourKey ? [t.tourKey] : []))];
      for (let i = 0; i < keys.length; i += 4) {
        const batch = await Promise.allSettled(keys.slice(i, i + 4).map(async key => [key, await getTourItemMapped(key)] as const));
        if (!active) return;
        setSelectedTours(old => ({ ...old, ...Object.fromEntries(batch.flatMap(result => result.status === "fulfilled" ? [result.value] : [])) }));
      }
    }
    void fetchDetails();
    return () => { active = false; };
  }, [manualTours]);
  const router = useRouter();
  const { theme } = useTheme();
  const palette = getPalette(theme === "dark");
  const [items, setItems] = useState<TourItem[]>([]);
  const [page, setPage] = useState(0);
  const [last, setLast] = useState(1);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState(false);
  async function load(next: number) {
    setBusy(true); setError(false);
    try {
      const sourceName = MODE_TOUR_TYPE[sourceMode as SearchMode];
      const id = Number(categoryId) || (sourceName ? await resolveCategoryHashByName(sourceName) : null);
      if (!id) { setPage(1); setLast(1); return; }
      const result = await getToursByCategoryMapped(id, next);
      setItems(old => next === 1 ? result.items : [...old, ...result.items]);
      setPage(next); setLast(result.meta?.last_page ?? 1);
    } catch { setError(true); } finally { setBusy(false); }
  }
  useEffect(() => { setItems([]); setPage(0); void load(1); }, [categoryId, sourceMode]);
  const openTour = (id: string) => router.push({ pathname: "/(root)/tour/[id]" as any, params: { id } });
  return <SafeAreaView style={{ flex: 1, backgroundColor: palette.surface }}>
    <View style={{ flexDirection: "row", alignItems: "center", padding: 16, gap: 16 }}>
      <TouchableOpacity accessibilityLabel="Quay lại" onPress={() => router.back()}><Text style={{ color: palette.brand, fontSize: 24 }}>‹</Text></TouchableOpacity>
      <Text style={{ flex: 1, fontSize: 20, color: palette.textPrimary, fontWeight: "700" }}>{label}</Text>
    </View>
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 110 }}>
      {manualTours.map((tour, index) => tour.tourKey && selectedTours[tour.tourKey] ? <TourCard key={tour.tourKey} tour={selectedTours[tour.tourKey]} onPress={() => openTour(tour.tourKey!)} /> : <TouchableOpacity key={tour.code + ":" + index} activeOpacity={0.8}
        onPress={() => { if(tour.tourKey) openTour(tour.tourKey); else void WebBrowser.openBrowserAsync(tour.link).catch(() => {}); }}
        style={{ backgroundColor: palette.surface, borderColor: palette.border, borderWidth: 1, borderRadius: 14, padding: 16, gap: 8 }}>
        <Text style={{ color: palette.textPrimary, fontSize: 16, fontWeight: "700" }}>{tour.name}</Text>
        <Text style={{ color: palette.textSecondary, fontSize: 13 }}>Mã tour: {tour.code}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Ionicons name="open-outline" size={16} color={palette.brand} />
          <Text style={{ color: palette.brand, fontWeight: "700" }}>{tour.tourKey ? "Xem chi tiết" : "Xem chi tiết trên website"}</Text>
        </View>
      </TouchableOpacity>)}
      {items.filter(tour=>!manualTours.some(t=>t.tourKey===(tour.tourKey??tour.id))).map(tour => <TourCard key={tour.id} tour={tour} onPress={() => router.push({ pathname: "/(root)/tour/[id]" as any, params: { id: String(tour.tourKey ?? tour.id) } })} />)}
      {busy && <ActivityIndicator color={palette.brand}/>}
      {!busy && error && <TouchableOpacity onPress={() => load(page+1)}><Text style={{ color: palette.brand, textAlign: "center" }}>Không tải được tour. Thử lại</Text></TouchableOpacity>}
      {!busy && !error && !items.length && !manualTours.length && <Text style={{ color: palette.textPrimary, textAlign: "center" }}>Hiện chưa có tour trong danh mục này.</Text>}
      {!busy && !error && page < last && <TouchableOpacity onPress={() => load(page+1)}><Text style={{ color: palette.brand, textAlign: "center", padding: 12 }}>Xem thêm tour</Text></TouchableOpacity>}
    </ScrollView>
    <ZaloFloatingButton />
  </SafeAreaView>;
}
