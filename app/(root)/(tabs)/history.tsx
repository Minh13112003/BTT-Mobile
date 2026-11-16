import TabHeader from "@/components/TabHeader";
import { useGuideTarget, useTabGuide } from "@/context/Guide_Context";
import { Footer } from "@/components/Footer";
import { FavoritesList } from "@/components/FavoritesList";
import { FONT_SIZE } from "@/constants/typography";
import { useChatbotLift } from "@/components/chatbot/ChatbotFloatingButton";
import ZaloFloatingButton from "@/components/ZaloFloatingButton";
import { getPalette, getShadow } from "@/constants/theme";
import { useAuth } from "@/context/Auth_Context";
import { useTheme } from "@/context/Theme_Context";
import { useCollapsibleHeader } from "@/hooks/useCollapsibleHeader";
import { formatDateTime } from "@/helper/datetime_helper";
import { getTransactionHistory } from "@/services/booking";
import { TourItem } from "@/services/tour";
import { formatDepartureDate } from "@/utils/tour";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  ActivityIndicator,
  FlatList,
  ImageBackground,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// Định nghĩa kiểu dữ liệu đơn hàng
interface OrderItem {
  id: string;
  tour: TourItem;
  quantity: number;
  originalPrice?: number;
  discountAmount?: number;
  price: number;
  voucher?: {
    id: string;
    code: string;
    title: string;
    subtitle: string;
    expiry: string;
    tag: string;
    description: string;
    value?: number;
    max?: number;
    status?: boolean;
    reuse?: boolean;
  };
  notice?: string;
  createdAt: string | Date;
  updatedAt: string | Date;
  status: string;
  departure?: {
    id?: string;
    tourCode?: string;
    departureDate?: string;
  };
}

export const MAP_STATUS_VN: Record<string, string> = {
  // Khớp backend common/app-booking.ts TRANG_THAI_DON (chủ dự án chốt 2026-11-16)
  PENDING: "Chờ xác nhận",
  CONFIRMED: "Đã xác nhận",
  DEPOSITED: "Đã cọc",
  PAID: "Đã thanh toán",
  ONGOING: "Đang đi tour",
  COMPLETED: "Hoàn thành",
  CANCELLED: "Đã hủy",
  REFUNDED: "Đã hoàn tiền",
};

const STATUS_OPTIONS = ["Tất cả", "Chờ xác nhận", "Đã xác nhận", "Đã cọc", "Đã thanh toán", "Đang đi tour", "Hoàn thành", "Đã hủy", "Đã hoàn tiền"];

const GREEN_STATUSES = ["Đã thanh toán", "Đã cọc", "Đã xác nhận", "Đang đi tour", "Hoàn thành"];
const RED_STATUSES = ["Đã hủy", "Đã hoàn tiền"];

/** Resolve the pill colors for a status, supporting light & dark themes. */
function statusTone(statusVn: string, isDark: boolean) {
  if (GREEN_STATUSES.includes(statusVn)) {
    return isDark
      ? { bg: "bg-slate-700", text: "text-emerald-300" }
      : { bg: "bg-green-50", text: "text-green-700" };
  }
  if (RED_STATUSES.includes(statusVn)) {
    return isDark
      ? { bg: "bg-slate-700", text: "text-red-300" }
      : { bg: "bg-red-50", text: "text-red-600" };
  }
  return isDark
    ? { bg: "bg-slate-700", text: "text-amber-300" }
    : { bg: "bg-[#FFF3DC]", text: "text-[#B5710A]" };
}

/**
 * Trang đầu của lịch sử, giữ lại giữa các lần vào tab: quay lại tab thì hiện ngay dữ liệu cũ,
 * rồi âm thầm tải bản mới (không còn màn "Đang tải..." mỗi lần vào).
 */
let historyCache: { userId: string; orders: OrderItem[]; hasNext: boolean } | null = null;

export default function HistoryScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const userId = user?.id ?? "";
  // Chỉ dùng cache của ĐÚNG người đang đăng nhập (đổi tài khoản không được thấy đơn của người trước).
  const cached = historyCache && historyCache.userId === userId ? historyCache : null;
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<"history" | "favorites">("history");
  const [loading, setLoading] = useState(cached === null);
  const [refreshing, setRefreshing] = useState(false);
  const [orders, setOrders] = useState<OrderItem[]>(cached?.orders ?? []);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(cached?.hasNext ?? false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<string>("Tất cả");
  const [chromeH, setChromeH] = useState(0);

  const flatListRef = useRef<FlatList<OrderItem>>(null);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const chatbotLift = useChatbotLift();

  const handleScrollY = useCallback((y: number) => setShowBackToTop(y > 300), []);
  const { translateY: headerTranslateY, scrollProps, reveal } = useCollapsibleHeader(
    chromeH,
    handleScrollY,
  );

  // Hướng dẫn lần đầu (constants/guideSteps.ts → history)
  useTabGuide("history", !loading);
  const tabsRef = useGuideTarget("history.tabs");
  const chipsRef = useGuideTarget("history.chips");
  const orderRef = useGuideTarget("history.order");

  // Danh sách Yêu thích không gắn scroll → luôn hiện lại header khi đổi tab con.
  useEffect(() => {
    reveal();
  }, [activeTab, reveal]);

  const filteredOrders = orders.filter((item) => {
    if (selectedStatus === "Tất cả") return true;
    const statusVn = MAP_STATUS_VN[item.status] || item.status;
    return statusVn === selectedStatus;
  });

  const LIMIT = 5;

  const { theme } = useTheme();
  const isDark = theme === "dark";
  const palette = getPalette(isDark);

  // Tải danh sách đơn hàng từ booking service
  const fetchOrders = async (pageNumber = 1, isLoadMore = false) => {
    try {
      const res = await getTransactionHistory(pageNumber, LIMIT);

      if (res?.data) {
        const items = Array.isArray(res.data.items) ? res.data.items : [];

        const meta = res.data.meta;

        setOrders((prev) => (isLoadMore ? [...prev, ...items] : items));

        setHasNext(meta?.hasNext ?? false);
        if (!isLoadMore) historyCache = { userId, orders: items, hasNext: meta?.hasNext ?? false };
      }
    } catch (err: any) {
      console.error("Lỗi khi tải lịch sử giao dịch:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  };

  // Mỗi lần vào tab: tải lại trang đầu âm thầm (đơn mới đặt, đổi trạng thái...). Nếu người dùng
  // đã cuộn tải thêm trang sau thì không ghi đè, tránh danh sách bị giật về đầu.
  useFocusEffect(
    useCallback(() => {
      if (page === 1) fetchOrders(1);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page]),
  );

  const onRefresh = () => {
    setRefreshing(true);
    setPage(1);
    fetchOrders(1);
  };

  const handleLoadMore = async () => {
    if (!hasNext || loadingMore) return;

    const nextPage = page + 1;

    setLoadingMore(true);
    setPage(nextPage);

    await fetchOrders(nextPage, true);
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("vi-VN", {
      style: "currency",
      currency: "VND",
    }).format(value);
  };

  const pendingCount = orders.filter(
    (o) => o.status === "PENDING",
  ).length;

  return (
    <View style={{ flex: 1, backgroundColor: palette.screenBg }}>
      <StatusBar style="light" />

      {/* Safe-area backdrop — RN edge-to-edge không còn tô màu status bar qua <StatusBar>, phải tự vẽ View phủ vùng safe-area-top */}
      <View style={{ height: insets.top, backgroundColor: isDark ? "#1E222B" : "#D0021B", zIndex: 20 }} />

      <LinearGradient colors={palette.gradient} style={{ flex: 1 }}>
        {activeTab === "favorites" ? (
          <FavoritesList headerHeight={chromeH} />
        ) : loading && !refreshing ? (
          <View className="flex-1 justify-center items-center" style={{ paddingTop: chromeH }}>
            <ActivityIndicator size="large" color={palette.spinner} />
            <Text className={`font-medium mt-2 ${isDark ? "text-slate-400" : "text-slate-500"}`}
              style={{ fontSize: FONT_SIZE.xs }}>
              Đang tải lịch sử giao dịch...
            </Text>
          </View>
        ) : (
          <Animated.FlatList
            ref={flatListRef}
            data={filteredOrders}
            keyExtractor={(item) => item.id}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: 16,
              paddingTop: chromeH + 10,
              paddingBottom: 24,
            }}
            {...scrollProps}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={palette.spinner}
                progressViewOffset={chromeH}
              />
            }
            onEndReached={handleLoadMore}
            onEndReachedThreshold={0.2}
            ListFooterComponent={
              <>
                {loadingMore ? (
                  <View className="py-4 justify-center items-center">
                    <ActivityIndicator size="small" color={palette.spinner} />
                  </View>
                ) : null}
                <Footer />
              </>
            }
            ListEmptyComponent={
              <View
                className={`rounded-[24px] p-8 items-center justify-center border border-dashed mt-4 ${
                  isDark
                    ? "bg-slate-800/40 border-slate-700"
                    : "bg-white border-slate-200"
                }`}
              >
                <Ionicons name="receipt-outline" size={48} color="#9CA3AF" />
                <Text
                  className={`font-bold mt-3 ${isDark ? "text-slate-400" : "text-slate-500"}`}
                  style={{ fontSize: FONT_SIZE.xs }}
                >
                  Bạn chưa có giao dịch nào
                </Text>
                <Text className="text-slate-400 text-center mt-1" style={{ fontSize: FONT_SIZE.xs }}>
                  Mọi giao dịch đặt tour du lịch của bạn sẽ hiển thị tại đây.
                </Text>
              </View>
            }
            renderItem={({ item, index }) => {
              const statusVn = MAP_STATUS_VN[item.status] || item.status;
              const tone = statusTone(statusVn, isDark);
              const hasDiscount = !!item.discountAmount && item.discountAmount > 0;
              const pct =
                hasDiscount && item.originalPrice
                  ? Math.round((item.discountAmount! / item.originalPrice) * 100)
                  : null;

              return (
                <View
                  ref={index === 0 ? orderRef : undefined}
                  collapsable={false}
                  className={`rounded-[24px] mb-4 overflow-hidden border ${
                    isDark
                      ? "bg-slate-800/90 border-slate-700/50"
                      : "bg-white border-slate-100"
                  }`}
                  style={getShadow(isDark, "md")}
                >
                  {/* Faint tour image blended under the card background */}
                  <ImageBackground
                    source={{ uri: Array.isArray(item.tour.imageUrl) ? item.tour.imageUrl[0] : item.tour.imageUrl }}
                    resizeMode="cover"
                    style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
                    imageStyle={{ opacity: isDark ? 0.3 : 0.22 }}
                  />

                  <View className="px-4 pb-4 pt-5">
                    {/* Top: name + code | status pill */}
                    <View className="flex-row justify-between items-start">
                      <View className="flex-1 mr-3">
                        <Text
                          style={{ fontSize: FONT_SIZE.md }}
                          className={`font-black leading-7 ${isDark ? "text-slate-100" : "text-[#1A1A2E]"}`}
                        >
                          {item.tour.name}
                        </Text>
                        <Text
                          style={{ fontSize: FONT_SIZE.xs }}
                          className={`font-medium mt-1.5 ${isDark ? "text-slate-500" : "text-slate-400"}`}
                        >
                          # {item.departure?.tourCode || (item.tour as any).code || "—"}
                        </Text>
                      </View>
                      <View className={`px-2.5 py-1.5 rounded-full self-start ${tone.bg}`}>
                        <Text className={`text-xs font-extrabold uppercase ${tone.text}`}>
                          {statusVn}
                        </Text>
                      </View>
                    </View>

                    {/* Divider */}
                    <View
                      className={`h-[1px] my-3 ${isDark ? "bg-slate-700/60" : "bg-slate-100"}`}
                    />

                    {/* Departure row */}
                    <View className="flex-row items-center mb-2">
                      <Ionicons
                        name="calendar-outline"
                        size={FONT_SIZE.xs}
                        color={isDark ? "#94A3B8" : "#9CA3AF"}
                      />
                      <Text
                        style={{ fontSize: FONT_SIZE.xs }}
                        className={`ml-2 font-bold ${isDark ? "text-slate-300" : "text-slate-600"}`}
                      >
                        Khởi hành: {formatDepartureDate(item.departure?.departureDate)} · {item.tour.duration}
                      </Text>
                    </View>

                    {/* Guests row */}
                    <View className="flex-row items-center mb-2">
                      <Ionicons
                        name="person-outline"
                        size={FONT_SIZE.xs}
                        color={isDark ? "#94A3B8" : "#9CA3AF"}
                      />
                      <Text
                        style={{ fontSize: FONT_SIZE.xs }}
                        className={`ml-2 font-bold ${isDark ? "text-slate-300" : "text-slate-600"}`}
                      >
                        {item.quantity} khách
                      </Text>
                    </View>

                    {/* Booking date row */}
                    <View className="flex-row items-center mb-2">
                      <Ionicons
                        name="time-outline"
                        size={FONT_SIZE.xs}
                        color={isDark ? "#94A3B8" : "#9CA3AF"}
                      />
                      <Text
                        style={{ fontSize: FONT_SIZE.xs }}
                        className={`ml-2 font-bold ${isDark ? "text-slate-300" : "text-slate-600"}`}
                      >
                        Ngày đặt: {formatDateTime(item.createdAt)}
                      </Text>
                    </View>

                    {/* Price row */}
                    <View className="flex-row items-center flex-wrap">
                      <Ionicons name="cash-outline" size={FONT_SIZE.xs} color="#D0021B" />
                      <Text className="ml-2 text-[#D0021B] font-black" style={{ fontSize: FONT_SIZE.xs }}>
                        {formatCurrency(item.price)}
                      </Text>
                      {hasDiscount && (
                        <>
                          <Text className="ml-2 text-slate-400 line-through text-xs">
                            {formatCurrency(item.originalPrice || 0)}
                          </Text>
                          {pct != null && (
                            <Text className="ml-2 text-green-600 font-bold text-xs">
                              −{pct}%
                            </Text>
                          )}
                        </>
                      )}
                      {item.tour.hasVat && (
                        <View className="ml-2 px-2 py-0.5 rounded-full bg-[#D0021B]/10">
                          <Text className="text-[#D0021B] font-extrabold text-xs uppercase">
                            Đã xuất VAT
                          </Text>
                        </View>
                      )}
                    </View>

                    {/* Notice if present */}
                    {!!item.notice && (
                      <Text
                        style={{ fontSize: FONT_SIZE.xs }}
                        className={`italic mt-2 ${isDark ? "text-slate-400" : "text-slate-500"}`}
                      >
                        Ghi chú: {item.notice}
                      </Text>
                    )}

                    {/* Actions */}
                    <View className="flex-row justify-end mt-3">
                      <TouchableOpacity
                        onPress={() =>
                          router.push({
                            pathname: "/detailTour" as any,
                            params: { id: item.id },
                          })
                        }
                        activeOpacity={0.8}
                        className={`flex-row items-center px-4 py-3 rounded-xl ${
                          isDark ? "bg-slate-700" : "bg-[#D0021B]/10"
                        }`}
                        style={{ minHeight: 44 }}
                      >
                        <Text
                          className={`font-extrabold mr-1.5 ${isDark ? "text-slate-200" : "text-[#D0021B]"}`}
                          style={{ fontSize: 16 }}
                        >
                          Chi tiết đơn
                        </Text>
                        <Ionicons
                          name="arrow-forward"
                          size={14}
                          color={isDark ? "#E5E7EB" : "#D0021B"}
                        />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              );
            }}
          />
        )}
      </LinearGradient>

      {/* Floating collapsing chrome: Header + filter chips */}
      <Animated.View
        onLayout={(e) => {
          const h = e.nativeEvent.layout.height;
          if (h && Math.abs(h - chromeH) > 1) setChromeH(h);
        }}
        style={{
          position: "absolute",
          top: insets.top,
          left: 0,
          right: 0,
          zIndex: 10,
          transform: [{ translateY: headerTranslateY }],
          backgroundColor: palette.gradient[0],
        }}
      >
        <TabHeader
          safeArea={false}
          guideTab="history"
          title={activeTab === "history" ? "Lịch sử đặt tour" : "Tour yêu thích"}
          subtitle={
            activeTab === "history"
              ? pendingCount > 0
                ? `${pendingCount} đơn hàng đang xử lý`
                : `${orders.length} đơn hàng`
              : "Tour bạn đã lưu lại"
          }
        />

        {/* Tab switch: Lịch sử / Yêu thích */}
        <View className="px-5 pt-3">
          <View
            ref={tabsRef}
            collapsable={false}
            className={`flex-row rounded-full p-1 ${isDark ? "bg-[#1E222B]" : "bg-slate-100"}`}
          >
            {(
              [
                { key: "history", label: "Lịch sử" },
                { key: "favorites", label: "Yêu thích" },
              ] as const
            ).map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <TouchableOpacity
                  key={tab.key}
                  onPress={() => setActiveTab(tab.key)}
                  activeOpacity={0.8}
                  className={`flex-1 items-center justify-center rounded-full py-2.5 ${
                    isActive ? "bg-[#D0021B]" : ""
                  }`}
                  style={{ minHeight: 44 }}
                >
                  <Text
                    className={`font-bold ${
                      isActive ? "text-white" : isDark ? "text-slate-300" : "text-slate-500"
                    }`}
                    style={{ fontSize: FONT_SIZE.xs }}
                  >
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Horizontal filter chips — chỉ áp dụng cho tab Lịch sử */}
        {activeTab === "history" && (
          <View ref={chipsRef} collapsable={false} style={{ paddingTop: 8, paddingBottom: 8 }}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
            >
              {STATUS_OPTIONS.map((status) => {
                const isActive = selectedStatus === status;
                return (
                  <TouchableOpacity
                    key={status}
                    onPress={() => setSelectedStatus(status)}
                    className={`px-[18px] py-3 rounded-full ${
                      isActive
                        ? "bg-[#D0021B]"
                        : isDark
                          ? "bg-[#1E222B] border border-slate-700"
                          : "bg-white"
                    }`}
                    style={[
                      { minHeight: 44, justifyContent: "center" },
                      isActive || isDark ? undefined : getShadow(isDark, "sm"),
                    ]}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={{ fontSize: 20 }}
                      className={`font-bold ${
                        isActive
                          ? "text-white"
                          : isDark
                            ? "text-slate-300"
                            : "text-slate-600"
                      }`}
                    >
                      {status}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}
      </Animated.View>

      {/* Back to Top Button */}
      {showBackToTop && (
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => {
            flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
          }}
          style={{
            position: "absolute",
            bottom: 74 + chatbotLift,
            right: 20,
            width: 50,
            height: 50,
            borderRadius: 25,
            backgroundColor: isDark ? "rgba(179,1,24,0.6)" : "rgba(208,2,27,0.55)",
            alignItems: "center",
            justifyContent: "center",
            ...(isDark
              ? getShadow(isDark, "lg")
              : {
                  shadowColor: "#000",
                  shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: 0,
                  shadowRadius: 8,
                  elevation: 0,
                }),
            zIndex: 99,
          }}
        >
          <Ionicons name="arrow-up" size={24} color="#FFFFFF" />
        </TouchableOpacity>
      )}

      <ZaloFloatingButton baseBottom={10} />
    </View>
  );
}
