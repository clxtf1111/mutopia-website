export type PreviewPartnerOfferStatus = "Draft" | "Pending review" | "Live" | "Paused" | "Scheduled" | "Expired";
export type PreviewPartnerOfferKind = "Service" | "Product" | "Event";

export interface PreviewPartnerOffer {
  id: string;
  businessName: string;
  kind: PreviewPartnerOfferKind;
  title: string;
  discount: string;
  pointsCost?: number | null;
  description: string;
  audience: string;
  region: string;
  startsOn: string;
  endsOn: string;
  terms: string;
  status: PreviewPartnerOfferStatus;
}

const STORAGE_KEY = "mutopia.preview.partnerOffers.v1";

export function readPreviewPartnerOffers(): PreviewPartnerOffer[] {
  if (typeof window === "undefined") return [];
  try {
    const value: unknown = JSON.parse(window.sessionStorage.getItem(STORAGE_KEY) ?? "[]");
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is PreviewPartnerOffer =>
      item !== null
      && typeof item === "object"
      && typeof item.id === "string"
      && typeof item.businessName === "string"
      && typeof item.title === "string"
      && typeof item.discount === "string"
      && (item.pointsCost === undefined || item.pointsCost === null || (typeof item.pointsCost === "number" && Number.isInteger(item.pointsCost) && item.pointsCost > 0))
      && typeof item.description === "string"
      && typeof item.region === "string"
      && typeof item.status === "string"
    );
  } catch {
    return [];
  }
}

export function savePreviewPartnerOffers(businessName: string, offers: Array<Omit<PreviewPartnerOffer, "businessName">>) {
  if (typeof window === "undefined") return;
  try {
    const current = readPreviewPartnerOffers().filter((offer) => offer.businessName !== businessName);
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify([
      ...current,
      ...offers.map((offer) => ({ ...offer, businessName })),
    ]));
  } catch {
    // A blocked browser session store should not interrupt local page interactions.
  }
}
