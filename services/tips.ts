import { BLOG_CATEGORY_TRAVEL_GUIDE, getBlogCategoryMapped, getBlogItemMapped, type NewsItem } from "./news";

export interface TravelTip {
  id: string;
  title: string;
  excerpt: string;
  content: string;
  imageUrl: string;
  destination: string;
  tags: string[];
  date: string;
  relatedSearchQuery?: string;
}

export interface TipsMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

export interface TipsListResponse {
  items: TravelTip[];
  meta: TipsMeta;
}

/** Constant dùng khi API chưa trả về destinations */
export const TIPS_DESTINATIONS = [
  "Tất cả",
  "Nhật Bản",
  "Hàn Quốc",
  "Trung Quốc",
  "Thái Lan",
  "Singapore",
  "Phú Quốc",
];

/**
 * Mẹo du lịch lấy từ website benthanhtourist.com (mục blog "Cẩm nang du lịch"), không còn gọi backend
 * (chủ dự án chốt 2026-11-16 khi chuyển API sang trang quản trị chat). Nội dung là HTML, màn chi tiết đã render HTML.
 */
const TIPS_CATEGORY = BLOG_CATEGORY_TRAVEL_GUIDE;

function mapTip(n: NewsItem): TravelTip {
  return {
    id: n.id,
    title: n.title,
    excerpt: n.excerpt ?? "",
    content: n.content ?? "",
    imageUrl: n.imageUrl,
    destination: n.categoryName ?? "Cẩm nang du lịch",
    tags: [],
    date: n.date,
  };
}

/** Danh sách mẹo du lịch (phân trang theo website). `destination` không còn dùng: website không lọc theo điểm đến. */
export const getTips = async (_destination?: string, page = 1, _limit = 10): Promise<{ data: TravelTip[] }> => {
  try {
    const { items } = await getBlogCategoryMapped(TIPS_CATEGORY, page);
    return { data: items.map((n) => mapTip({ ...n, categoryName: "Cẩm nang du lịch" })) };
  } catch {
    return { data: [] };
  }
};

/** Chi tiết một mẹo (bài viết website). */
export const getTipById = async (id: string): Promise<{ data: TravelTip | null }> => {
  try {
    const n = await getBlogItemMapped(id);
    return { data: n ? mapTip(n) : null };
  } catch {
    return { data: null };
  }
};

/** Website không chia mẹo theo điểm đến; giữ hàm để màn hình cũ không lỗi. */
export const getTipDestinations = async (): Promise<string[]> => ["Tất cả"];
