import { useEffect, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ActivityIndicator, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { TourCard } from "@/components/tour/TourCard";
import { getToursByCategoryMapped, TourItem } from "@/services/tour";
import { useTheme } from "@/context/Theme_Context";
import { getPalette } from "@/constants/theme";
import ZaloFloatingButton from "@/components/ZaloFloatingButton";

export default function MobileCategory() {
  const { categoryId, label } = useLocalSearchParams<{ categoryId: string; label: string }>();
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
      const result = await getToursByCategoryMapped(Number(categoryId), next);
      setItems(old => next === 1 ? result.items : [...old, ...result.items]);
      setPage(next); setLast(result.meta?.last_page ?? 1);
    } catch { setError(true); } finally { setBusy(false); }
  }
  useEffect(() => { setItems([]); setPage(0); void load(1); }, [categoryId]);
  return <SafeAreaView style={{ flex: 1, backgroundColor: palette.surface }}>
    <View style={{ flexDirection: "row", alignItems: "center", padding: 16, gap: 16 }}>
      <TouchableOpacity accessibilityLabel="Quay lại" onPress={() => router.back()}><Text style={{ color: palette.brand, fontSize: 24 }}>‹</Text></TouchableOpacity>
      <Text style={{ flex: 1, fontSize: 20, color: palette.textPrimary, fontWeight: "700" }}>{label}</Text>
    </View>
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 110 }}>
      {items.map(tour => <TourCard key={tour.id} tour={tour} onPress={() => router.push({ pathname: "/(root)/tour/[id]" as any, params: { id: String(tour.tourKey ?? tour.id) } })} />)}
      {busy && <ActivityIndicator color={palette.brand}/>}
      {!busy && error && <TouchableOpacity onPress={() => load(page+1)}><Text style={{ color: palette.brand, textAlign: "center" }}>Không tải được tour. Thử lại</Text></TouchableOpacity>}
      {!busy && !error && !items.length && <Text style={{ color: palette.textPrimary, textAlign: "center" }}>Hiện chưa có tour trong danh mục này.</Text>}
      {!busy && !error && page < last && <TouchableOpacity onPress={() => load(page+1)}><Text style={{ color: palette.brand, textAlign: "center", padding: 12 }}>Xem thêm tour</Text></TouchableOpacity>}
    </ScrollView>
    <ZaloFloatingButton />
  </SafeAreaView>;
}
