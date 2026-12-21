import React, { Fragment, useState } from "react";

import ChatTourCard from "@/components/chatbot/ChatTourCard";
import Icon from "@/components/Icon";
import { FONT_SIZE } from "@/constants/typography";
import type { ChatMessage } from "@/context/ChatbotContext";
import type { ChatAction, ChatBooking, ChatChoice, ChatTour } from "@/services/chatbot";
import { openLink } from "@/utils/links";

interface Props {
  message: ChatMessage;
  isDark: boolean;
  onTourPress: (tour: ChatTour) => void;
  onRetry: (messageId: string) => void;
  /** Tin lỗi chỉ cho "Thử lại" khi nó là tin cuối cùng. */
  canRetry: boolean;
  /** Bấm nút trong luồng đặt tour. */
  onAction: (action: ChatAction, label: string, messageId: string) => void;
  /** Xem trạng thái đơn khi chatbot đã dẫn tới. */
  onOpenBooking: (booking: ChatBooking) => void;
  /** Chỉ tin cuối (và không đang chờ trả lời) mới bấm được nút. */
  canAct: boolean;
}

export default function ChatMessageBubble({ message, isDark, onTourPress, onRetry, canRetry, onAction, onOpenBooking, canAct }: Props) {
  const text = isDark ? "#E8EAF0" : "#1A1A2E";
  const [imageOpen, setImageOpen] = useState(false);

  if (message.role === "system") {
    return (
      <div className="flex justify-center">
        <span
          className="font-semibold"
          style={{
            padding: "6px 14px",
            borderRadius: 999,
            fontSize: FONT_SIZE.xxs,
            background: isDark ? "#2A2E38" : "#E8EAF0",
            color: isDark ? "#C8CDD9" : "#4B4F5C",
          }}
        >
          {message.text}
        </span>
      </div>
    );
  }

  if (message.role === "user") {
    return (
      <div
        style={{
          alignSelf: "flex-end",
          maxWidth: "80%",
          padding: "11px 14px",
          borderRadius: 18,
          borderBottomRightRadius: 6,
          lineHeight: "24px",
          fontSize: FONT_SIZE.xxs,
          color: "#FFFFFF",
          overflowWrap: "anywhere",
          whiteSpace: "pre-wrap",
          background: isDark ? "linear-gradient(180deg, #C21E2E, #8F0F1B)" : "linear-gradient(180deg, #E8212F, #C00119)",
        }}
      >
        {message.text}
      </div>
    );
  }

  const isLimit = message.kind === "limit";
  const isError = message.kind === "error";
  const bg = isLimit ? (isDark ? "#3A2E12" : "#FFF7E6") : isError ? (isDark ? "#3A1D22" : "#FFF7F8") : isDark ? "#1E222B" : "#FFFFFF";
  const border = isLimit ? (isDark ? "#6B5518" : "#F5DDA4") : isError ? (isDark ? "#6B2A33" : "#F3C4CA") : isDark ? "#2D3342" : "#ECEEF3";
  const textColor = isLimit ? (isDark ? "#F5DDA4" : "#5C3A00") : text;
  const tours = message.tours ?? [];

  return (
    <div
      style={{
        alignSelf: "flex-start",
        maxWidth: tours.length > 0 || message.handoff ? "94%" : "86%",
        padding: "11px 14px",
        borderRadius: 18,
        borderBottomLeftRadius: 6,
        background: bg,
        border: `1px solid ${border}`,
      }}
    >
      {message.fromStaff ? (
        <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 2, color: isDark ? "#FF9AA2" : "#B30118" }}>Nhân viên BenThanh Tourist</div>
      ) : null}
      {message.text ? (
        <div style={{ lineHeight: "24px", fontSize: FONT_SIZE.xxs, color: textColor, overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}>
          {message.text}
        </div>
      ) : null}
      {message.attachment?.type.startsWith("image/") ? (
        <>
          <button onClick={() => setImageOpen(true)} aria-label={`Xem ảnh ${message.attachment.name}`} style={{ marginTop: 8 }}>
            <img src={message.attachment.url} alt={message.attachment.name} style={{ maxWidth: 220, maxHeight: 180, borderRadius: 10 }} />
          </button>
          {imageOpen ? <div onClick={() => setImageOpen(false)} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === "Escape") setImageOpen(false); }} style={{ position: "fixed", inset: 0, zIndex: 2000, background: "#000E", display: "grid", placeItems: "center" }}><img src={message.attachment.url} alt={message.attachment.name} style={{ maxWidth: "95vw", maxHeight: "85vh" }} /></div> : null}
        </>
      ) : null}
      {message.attachment?.type === "application/pdf" ? (
        <button onClick={() => openLink(message.attachment!.url)} style={{ marginTop: 8, padding: 10, borderRadius: 10, background: isDark ? "#2A2E38" : "#F1F2F6", color: textColor }}>
          PDF · {message.attachment.name} · {(message.attachment.size / 1024 / 1024).toFixed(1)} MB
        </button>
      ) : null}

      {isError && message.retryText && canRetry ? (
        <button
          onClick={() => onRetry(message.id)}
          className="font-bold"
          style={{
            marginTop: 10,
            height: 44,
            padding: "0 16px",
            borderRadius: 999,
            fontSize: FONT_SIZE.xxs,
            border: `1.5px solid ${isDark ? "#6B2A33" : "#F3C4CA"}`,
            background: isDark ? "#1E222B" : "#FFFFFF",
            color: isDark ? "#FF8A93" : "#B30118",
          }}
        >
          Thử lại
        </button>
      ) : null}

      {message.handoff ? (
        <button
          onClick={() => openLink(message.handoff!.zalo_url)}
          className="block w-full text-left"
          style={{
            marginTop: 10,
            padding: 12,
            borderRadius: 14,
            background: isDark ? "#14281C" : "#E8F5EA",
            border: `1px solid ${isDark ? "#245C36" : "#B7E0BE"}`,
          }}
        >
          <span className="flex items-center font-bold" style={{ gap: 8, fontSize: FONT_SIZE.xxs, color: isDark ? "#4CC27E" : "#0B5F2F" }}>
            <Icon name="chatbox-ellipses-outline" size={18} color={isDark ? "#4CC27E" : "#0B5F2F"} />
            Nhắn Zalo nhân viên CSKH
          </span>
          {message.handoff.tom_tat ? (
            <span style={{ display: "block", marginTop: 6, lineHeight: "22px", fontSize: FONT_SIZE.xxs, color: isDark ? "#9FD3AE" : "#3D6B47" }}>
              Nhân viên đã có tóm tắt: “{message.handoff.tom_tat}”
            </span>
          ) : null}
        </button>
      ) : null}

      {message.choices?.length ? (
        <ChatChoices message={message} isDark={isDark} disabled={!canAct || !!message.answered} onAction={onAction} />
      ) : null}

      {message.booking ? (
        <button
          onClick={() => onOpenBooking(message.booking!)}
          className="font-extrabold w-full"
          style={{
            marginTop: 10,
            minHeight: 44,
            padding: "0 16px",
            borderRadius: 999,
            fontSize: FONT_SIZE.xxs,
            color: "#FFFFFF",
            background: "#D0021B",
          }}
        >
          {message.language === "en" ? "View booking status" : "Xem trạng thái đơn"}
        </button>
      ) : null}

      {tours.length > 0 ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }}>
          {tours.map((tour, index) => (
            <Fragment key={`${tour.id}-${tour.tour_key}`}>
              {tour.phan_cach_truoc ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: index > 0 ? 6 : 0 }}>
                  {index > 0 ? <div style={{ height: 1, background: isDark ? "#3A4152" : "#D5D8E0" }} /> : null}
                  <div style={{ fontSize: FONT_SIZE.xxs, lineHeight: "20px", fontWeight: 700, color: isDark ? "#C4C9D6" : "#555B6A" }}>
                    {tour.phan_cach_truoc}
                  </div>
                </div>
              ) : null}
              <ChatTourCard tour={tour} language={message.language} isDark={isDark} onPress={onTourPress} />
            </Fragment>
          ))}
          <div style={{ marginTop: 1, lineHeight: "22px", fontSize: FONT_SIZE.xxs, color: isDark ? "#8A92A6" : "#8A8E9A" }}>
            {message.language === "en" ? "Prices and availability may change. See the tour details." : "Giá và chỗ còn lại có thể thay đổi, xem chi tiết trong tour."}
          </div>
        </div>
      ) : null}
    </div>
  );
}


/** Nút bấm của luồng đặt tour: chọn 1 (bấm là gửi) hoặc chọn nhiều (bật/tắt rồi bấm "Xác nhận"). */
function ChatChoices({
  message,
  isDark,
  disabled,
  onAction,
}: {
  message: ChatMessage;
  isDark: boolean;
  disabled: boolean;
  onAction: (action: ChatAction, label: string, messageId: string) => void;
}) {
  const [picked, setPicked] = useState<string[]>([]);
  const [guestChoice, setGuestChoice] = useState<string | null>(null);
  const [adults, setAdults] = useState("");
  const [children, setChildren] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const english = message.language === "en";
  const t = (vi: string, en: string) => english ? en : vi;
  const fieldStyle = {
    width: "100%", minHeight: 44, borderRadius: 8, border: `1px solid ${isDark ? "#64748B" : "#D5D8E0"}`,
    padding: 8, backgroundColor: isDark ? "#1E222B" : "#FFFFFF", color: isDark ? "#E8EAF0" : "#1A1A2E", fontSize: FONT_SIZE.xxs,
  };
  const chooseGuests = (id: string) => {
    setGuestChoice(id);
    setAdults(id === "sl:custom" ? "" : id.slice(3).split(",")[0]);
    setChildren("");
    setError("");
  };
  const submitGuests = () => {
    const a = Number(adults), c = Number(children || 0);
    if (!Number.isInteger(a) || !Number.isInteger(c) || a < 1 || c < 0 || a + c > 20) {
      setError(t("Nhập ít nhất 1 người lớn, tổng tối đa 20 khách.", "Enter at least 1 adult, up to 20 guests in total."));
      return;
    }
    const label = english ? `${a} adult(s)${c ? `, ${c} child(ren)` : ""}` : `${a} người lớn${c ? `, ${c} trẻ em` : ""}`;
    onAction({ id: `sl:${a},${c},0`, note: note.trim() }, label, message.id);
  };
  const choices = message.choices ?? [];
  const multi = !!message.multi;
  const toiDa = message.toiDa ?? 99;
  // Trong chế độ chọn nhiều, "nguoi:skip" và "huy" là nút hành động riêng, không phải ô tick.
  const isPickable = (c: ChatChoice) => multi && c.id.startsWith("nguoi:") && c.id !== "nguoi:skip";
  const brand = isDark ? "#FF8A93" : "#B30118";
  const border = isDark ? "#4A2A30" : "#F3C4CA";

  const toggle = (c: ChatChoice) => {
    const id = c.id.replace("nguoi:", "");
    setPicked((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= toiDa ? prev : [...prev, id]));
  };

  const names = choices.filter((c) => picked.includes(c.id.replace("nguoi:", ""))).map((c) => c.label.split(" · ")[0]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 10, opacity: disabled ? 0.55 : 1 }}>
      {choices.map((c) => {
        const pickable = isPickable(c);
        const on = guestChoice === c.id || (pickable && picked.includes(c.id.replace("nguoi:", "")));
        const primary = c.id === "xn:dong_y";
        return (
          <button
            key={c.id}
            disabled={disabled}
            role={pickable ? "checkbox" : "button"}
            aria-checked={pickable ? on : undefined}
            onClick={() => (pickable ? toggle(c) : c.id.startsWith("sl:") ? chooseGuests(c.id) : onAction({ id: c.id }, c.label, message.id))}
            className="flex items-center text-left font-bold"
            style={{
              minHeight: 44,
              padding: "8px 14px",
              borderRadius: 14,
              gap: 10,
              fontSize: FONT_SIZE.xxs,
              border: `1.5px solid ${on || primary ? "#D0021B" : border}`,
              background: primary ? "#D0021B" : on ? (isDark ? "#3A1B20" : "#FDECEE") : isDark ? "#1E222B" : "#FFFFFF",
              color: primary ? "#FFFFFF" : c.id === "huy" ? (isDark ? "#8A92A6" : "#6B6F7B") : brand,
            }}
          >
            {pickable ? (
              <span
                aria-hidden
                className="flex items-center justify-center flex-shrink-0"
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 6,
                  border: `2px solid ${on ? "#D0021B" : isDark ? "#64748B" : "#A3A8B5"}`,
                  background: on ? "#D0021B" : "transparent",
                }}
              >
                {on ? <Icon name="checkmark" size={14} color="#FFFFFF" strokeWidth={3} /> : null}
              </span>
            ) : null}
            <span style={{ flex: 1, minWidth: 0 }}>{c.label}</span>
          </button>
        );
      })}
      {guestChoice && !disabled ? (
        <form onSubmit={(e) => { e.preventDefault(); submitGuests(); }} style={{ display: "flex", flexDirection: "column", gap: 8, padding: 12, borderRadius: 14, backgroundColor: isDark ? "#2A2E38" : "#FFFFFF" }}>
          {guestChoice === "sl:custom" ? <>
            <label>{t("Người lớn", "Adults")}<input value={adults} onChange={(e) => setAdults(e.target.value)} required min={1} max={20} type="number" inputMode="numeric" style={fieldStyle} /></label>
            <label>{t("Trẻ em", "Children")}<input value={children} onChange={(e) => setChildren(e.target.value)} placeholder="0" min={0} max={19} type="number" inputMode="numeric" style={fieldStyle} /></label>
          </> : null}
          <label>{t("Lưu ý (không bắt buộc)", "Notes (optional)")}
            <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("Ví dụ: người cao tuổi, bé sơ sinh...", "E.g. elderly travellers, infants...")} maxLength={300} rows={2} style={fieldStyle} />
          </label>
          {error ? <span role="alert" style={{ color: brand }}>{error}</span> : null}
          <button type="submit" style={{ minHeight: 44, borderRadius: 12, backgroundColor: "#D0021B", color: "#FFFFFF", fontWeight: 700 }}>{t("Tiếp tục", "Continue")}</button>
        </form>
      ) : null}
      {multi ? (
        <button
          disabled={disabled || picked.length === 0}
          onClick={() =>
            onAction({ id: "nguoi:ok", values: picked }, names.length ? `Đi cùng: ${names.join(", ")}` : "Xác nhận", message.id)
          }
          className="font-extrabold"
          style={{
            minHeight: 44,
            borderRadius: 999,
            fontSize: FONT_SIZE.xxs,
            color: picked.length === 0 ? (isDark ? "#6B7280" : "#8A8E9A") : "#FFFFFF",
            background: picked.length === 0 ? (isDark ? "#2A2E38" : "#E4E6EC") : "#D0021B",
          }}
        >
          {picked.length === 0 ? `Chọn tối đa ${toiDa} người` : `Xác nhận (${picked.length}/${toiDa})`}
        </button>
      ) : null}
    </div>
  );
}
