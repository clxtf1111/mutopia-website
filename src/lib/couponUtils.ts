import type { CouponOut } from "./api";

export type CouponLike = {
  id?: number;
  category?: string | null;
  type?: string | null;
  template_name?: string | null;
  notes?: string | null;
  expires_at?: string | null;
};

export type CouponGroupType = "general" | "special";

export function getCouponType(coupon: CouponLike): CouponGroupType {
  if (
    coupon.category === "invite" ||
    coupon.category === "cash" ||
    coupon.type === "invite" ||
    coupon.type === "membership" ||
    coupon.type === "invitee_gift" ||
    coupon.type === "membership_gift" ||
    coupon.category === "invitee_gift"
  ) {
    return "general";
  }
  return "special";
}

export function getGeneralCouponCategory(coupon: CouponLike): "cash" | "invite" {
  return coupon.category === "cash" ||
    coupon.type === "cash" ||
    coupon.type === "membership" ||
    coupon.type === "membership_gift" ||
    coupon.type === "invitee_gift" ||
    coupon.category === "invitee_gift"
    ? "cash"
    : "invite";
}

export function formatCouponCategory(category: string | null | undefined, type?: string | null): string {
  const mapping: Record<string, string> = {
    cash: "Cash credit",
    gift: "Special gift",
    birthday: "Birthday",
    invite: "Invite credit",
    custom: "Custom coupon",
    invitee_gift: "Cash credit",
  };
  return (type && mapping[type]) || mapping[category ?? ""] || category || "Coupon";
}

export function getCouponDisplayName(coupon: CouponLike): string {
  if (coupon.category === "birthday" && coupon.type === "cash") return "Birthday";
  if (coupon.category === "gift" || coupon.category === "custom") {
    if (coupon.notes?.trim()) return coupon.notes;
    if (coupon.type && coupon.type !== "gift" && coupon.type !== "custom") return coupon.type;
    return formatCouponCategory(coupon.category, coupon.type);
  }
  const knownCategory = ["cash", "gift", "birthday", "invite", "custom", "invitee_gift"].includes(coupon.category ?? "");
  if (knownCategory || ["cash", "membership", "invite", "invitee_gift", "membership_gift"].includes(coupon.type ?? "")) {
    return formatCouponCategory(coupon.category, coupon.type);
  }
  return coupon.type || coupon.template_name || "Coupon";
}

export function selectAppliedBookingCoupons<T extends CouponLike & { id: number }>(coupons: readonly T[]): T[] {
  const gift = coupons.filter((coupon) => coupon.id > 0 && ["gift", "membership_gift"].some((type) => coupon.category === type || coupon.type === type))
    .sort(byCouponExpiry)[0]
    ?? coupons.find((coupon) => coupon.id < 0);
  const nonGift = coupons.find((coupon) => coupon.category === "birthday" || coupon.type === "birthday")
    ?? coupons.find((coupon) => coupon.category === "custom" || coupon.type === "custom");
  return [gift, nonGift].filter((coupon): coupon is T => Boolean(coupon));
}

export function groupCoupons<T extends CouponLike>(coupons: readonly T[]) {
  const general: T[] = [];
  const special: T[] = [];
  for (const coupon of coupons) {
    (getCouponType(coupon) === "general" ? general : special).push(coupon);
  }
  return { general, special };
}

// Match redemption order when more than one real gift is selected.
function byCouponExpiry(a: { id: number; expires_at?: string | null }, b: typeof a): number {
  const aExpiry = a.expires_at ? Date.parse(a.expires_at) : Infinity;
  const bExpiry = b.expires_at ? Date.parse(b.expires_at) : Infinity;
  return aExpiry - bExpiry || a.id - b.id;
}

export function isUsableBookingCoupon(coupon: CouponOut, now = Date.now()): boolean {
  return coupon.status === "active" &&
    (!coupon.valid_from || Date.parse(coupon.valid_from) <= now) &&
    Boolean(coupon.expires_at && Date.parse(coupon.expires_at) > now);
}

export function getNextMembershipCoupon(coupons: readonly CouponOut[]): CouponOut | undefined {
  const now = Date.now();
  return coupons.filter((coupon) => coupon.type === "membership_gift" && isUsableBookingCoupon(coupon, now))
    .sort(byCouponExpiry)[0];
}
