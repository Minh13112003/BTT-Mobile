import Constants from "expo-constants";

// Backend app = trang quản trị chat BenThanh Tourist (chuyển từ backend e-commerce ngày 2026-11-16).
// Đặt EXPO_PUBLIC_API_URL (hoặc extra.apiUrl) là tên miền gốc, ví dụ https://chatadmin.benthanhtourist.com
const API_BASE_URL =
  Constants.expoConfig?.extra?.apiUrl ||
  process.env.EXPO_PUBLIC_API_URL ||
  "https://default-api.com";
/** Mọi API của app nằm dưới /api/v1/app (tách khỏi API nhân viên). */
export const APP_API = `${API_BASE_URL}/api/v1/app`;

//Auth APIs
export const URL_Login = `${APP_API}/auth/login`;
/** Đã bỏ: app không còn đăng ký, nhân viên tạo tài khoản cho khách. */
export const URL_Register = `${APP_API}/auth/register`;
export const URL_Logout = `${APP_API}/auth/logout`;

//User APIs
export const URL_UpdateProfile = `${APP_API}/users/me`;
export const URL_ChangePassword = `${APP_API}/users/me/password`;
export const URL_GetMe = `${APP_API}/users/me`;

//Booking APIs
/** Không có trên backend mới, không màn hình nào gọi. */
export const URL_DashboardOverview = `${APP_API}/bookings/dashboard`;
export const URL_TransactionHistory = `${APP_API}/bookings/me?`;
export const URL_GetBookingById = `${APP_API}/bookings/`;
export const URL_Booking = `${APP_API}/bookings`;
/** Số chỗ còn đặt được của 1 đợt khởi hành nguồn Laravel (stock_qty − khách đã đặt qua app). */
export const URL_LaravelSeats = `${APP_API}/bookings/laravel-seats`;

//Voucher APIs
export const URL_GetVouchers = `${APP_API}/vouchers?`;

//Tour APIs NestJS cũ: không còn gọi, tour lấy từ website (services/tour.ts)
export const URL_GetTours = `${API_BASE_URL}/api/v1/tours?`;
export const URL_GetTourById = `${API_BASE_URL}/api/v1/tours/`;
export const URL_GetNewestTours = `${API_BASE_URL}/api/v1/tours/newest`;
export const URL_GetHotTours = `${API_BASE_URL}/api/v1/tours/hot`;
export const URL_GetPopularTours = `${API_BASE_URL}/api/v1/tours/popular`;
export const URL_GetToursByType = `${API_BASE_URL}/api/v1/tours/by-type`;

//Tour APIs (Laravel — xem .claude/rules/laravel-migration.md)
export const LARAVEL_API_BASE_URL =
  process.env.EXPO_PUBLIC_BASE_BTT_URL || "https://benthanhtourist.com";
export const URL_GetTourCategories = `${LARAVEL_API_BASE_URL}/api/tour/categories`;
export const URL_GetToursByCategory = `${LARAVEL_API_BASE_URL}/api/tour/category`;
export const URL_GetTourItem = `${LARAVEL_API_BASE_URL}/api/tour/item`;
export const URL_GetTourHot = `${LARAVEL_API_BASE_URL}/api/tour/hot`;
export const URL_GetTourList = `${LARAVEL_API_BASE_URL}/api/tour/list`;

//Blog APIs (Laravel — xem .claude/rules/laravel-migration.md)
export const URL_GetBlogCategories = `${LARAVEL_API_BASE_URL}/api/blog/categories`;
export const URL_GetBlogCategory = `${LARAVEL_API_BASE_URL}/api/blog/category`;
export const URL_GetBlogItem = `${LARAVEL_API_BASE_URL}/api/blog/item`;

//Departure APIs
export const URL_GetDeparturesByTour = `${APP_API}/departures/tour/`;
/** Không có trên backend mới (ngày khởi hành lấy từ chi tiết tour website). */
export const URL_GetDepartureById = `${APP_API}/departures/`;

//Notification APIs
export const URL_GetNotifications = `${APP_API}/notifications`;
export const URL_UnreadCount = `${APP_API}/notifications/unread-count`;
export const URL_ReadAllNotifications = `${APP_API}/notifications/read-all`;
export const URL_ReadNotification = `${APP_API}/notifications/`; // + `${id}/read`

//Referral: đã bỏ mã giới thiệu (chủ dự án 2026-11-16), backend mới không có
export const URL_GetReferralStats = `${APP_API}/users/referral`;

//Feedback APIs
export const URL_PostFeedback = `${APP_API}/feedbacks`;

//Push notification
export const URL_RegisterFcmToken = `${APP_API}/users/me/fcm-token`;

//Avatar
export const URL_UpdateAvatar = `${APP_API}/users/me/avatar`;

//News, Travel Tips NestJS cũ: không còn gọi, lấy từ blog website (services/news.ts, services/tips.ts)
export const URL_GetNews = `${API_BASE_URL}/api/v1/news`;
export const URL_GetNewsById = `${API_BASE_URL}/api/v1/news/`;

//Travel Tips APIs
export const URL_GetTravelTips = `${API_BASE_URL}/api/v1/travel-tips`;
export const URL_GetTravelTipById = `${API_BASE_URL}/api/v1/travel-tips/`;
export const URL_GetTravelTipDestinations = `${API_BASE_URL}/api/v1/travel-tips/destinations`;

//PIN APIs
export const URL_PinStatus = `${APP_API}/users/me/pin-status`;
export const URL_SetPin = `${APP_API}/users/me/pin`;
export const URL_VerifyPin = `${APP_API}/users/me/pin/verify`;
export const URL_ChangePin = `${APP_API}/users/me/pin`;

//Thân nhân: đã bỏ (chủ dự án 2026-11-16), backend mới không có
export const URL_Relatives = `${APP_API}/relatives`;

//Favorite APIs
export const URL_GetMyFavorites = `${APP_API}/favorites/me`;
export const URL_IsFavorited = `${APP_API}/favorites/`; // + tourKey
export const URL_AddFavorite = `${APP_API}/favorites`;
export const URL_RemoveFavorite = `${APP_API}/favorites/`; // + tourKey
