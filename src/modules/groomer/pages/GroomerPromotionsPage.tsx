import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, Copy, Gift, Megaphone, Plus, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";
import AccountContentContainer from "@/components/layout/AccountContentContainer";
import { createPartnerOffer, getMyPartnerProfile, getPartnerBoostBalance, getPartnerOffers, updateIndependentGroomerPartnerProfile, updatePartnerOffer, uploadPartnerOfferImage, type LocalOfferOut, type PartnerBoostBalanceOut, type PartnerOfferCreateIn, type PartnerProfileOut } from "@/lib/api";
import OfferAudienceFields from "@/modules/partner/OfferAudienceFields";
import PartnerBoostPurchasePanel from "@/modules/partner/PartnerBoostPurchasePanel";
import PartnerReferralProgress from "@/modules/partner/PartnerReferralProgress";

function localDateTime(value: string) {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function localDateTimeInput(value: string | null) {
  if (!value) return "";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}T${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`;
}

export default function GroomerPromotionsPage() {
  const [profile, setProfile] = useState<PartnerProfileOut | null>(null);
  const [offers, setOffers] = useState<LocalOfferOut[]>([]);
  const [boost, setBoost] = useState<PartnerBoostBalanceOut | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [title, setTitle] = useState("");
  const [discount, setDiscount] = useState("");
  const [description, setDescription] = useState("");
  const [region, setRegion] = useState("");
  const [category, setCategory] = useState("grooming");
  const [petType, setPetType] = useState("all");
  const [petBreeds, setPetBreeds] = useState<string[]>([]);
  const [petSizes, setPetSizes] = useState<string[]>([]);
  const [petLifeStages, setPetLifeStages] = useState<string[]>([]);
  const [pointsCost, setPointsCost] = useState("0");
  const [minimumSpend, setMinimumSpend] = useState("");
  const [claimLimit, setClaimLimit] = useState("");
  const [editingOfferId, setEditingOfferId] = useState<number | null>(null);
  const [promoted, setPromoted] = useState(false);
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [partnerName, setPartnerName] = useState("");
  const [partnerEmail, setPartnerEmail] = useState("");
  const [partnerAddress, setPartnerAddress] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      // This endpoint also provisions the partner profile for an approved groomer
      // who has not yet published a report, so the credits workspace is available.
      const credits = await getPartnerBoostBalance();
      const [partner, partnerOffers] = await Promise.all([getMyPartnerProfile(), getPartnerOffers()]);
      setBoost(credits);
      setProfile(partner);
      setPartnerName(partner.business_name);
      setPartnerEmail(partner.contact_email);
      setPartnerAddress(partner.address);
      setOffers(partnerOffers.items);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not load partner promotions.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const savePartnerDetails = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true); setError("");
    try {
      const saved = await updateIndependentGroomerPartnerProfile({
        business_name: partnerName.trim(),
        contact_email: partnerEmail.trim(),
        address: partnerAddress.trim(),
      });
      setProfile(saved);
      setNotice("Partner profile updated.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not update the partner profile.");
    } finally { setSaving(false); }
  };

  const copyInvite = async (type: "owners" | "partners") => {
    if (!profile?.invite_code) return;
    const url = type === "owners"
      ? `${window.location.origin}/?partner_invite_code=${encodeURIComponent(profile.invite_code)}`
      : `${window.location.origin}/partner/join?partner_invite_code=${encodeURIComponent(profile.invite_code)}`;
    try {
      await navigator.clipboard.writeText(url);
      setNotice(type === "owners" ? "Pet-parent invite link copied." : "Partner invite link copied.");
    } catch {
      setNotice(`Share code: ${profile.invite_code}`);
    }
  };

  const publishOffer = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload: PartnerOfferCreateIn = {
        title: title.trim(),
        description: description.trim(),
        category,
        discount_label: discount.trim(),
        points_cost: Math.max(0, Math.floor(Number(pointsCost) || 0)),
        minimum_spend: minimumSpend.trim() ? Number(minimumSpend) : null,
        region: region.trim(),
        pet_types: petType === "all" ? [] : [petType],
        pet_breeds: petBreeds,
        pet_sizes: petSizes,
        pet_life_stages: petLifeStages,
        claim_limit: claimLimit.trim() ? Math.floor(Number(claimLimit)) : null,
        starts_at: localDateTime(startsAt),
        ends_at: localDateTime(endsAt),
        status: "live",
        promoted,
      };
      const saved = editingOfferId ? await updatePartnerOffer(editingOfferId, payload) : await createPartnerOffer(payload);
      setOffers((current) => editingOfferId ? current.map((offer) => offer.id === saved.id ? saved : offer) : [saved, ...current]);
      setTitle(""); setDiscount(""); setDescription(""); setPointsCost("0"); setMinimumSpend(""); setPromoted(false); setPetType("all"); setPetBreeds([]); setPetSizes([]); setPetLifeStages([]);
      setClaimLimit("");
      setEditingOfferId(null);
      setNotice(saved.status === "pending_review" ? "Offer submitted for review. It will appear in Local Offers after approval." : editingOfferId ? "Offer updated." : "Your offer was saved.");
      setBoost(await getPartnerBoostBalance());
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not publish this offer.");
    } finally { setSaving(false); }
  };

  const editOffer = (offer: LocalOfferOut) => {
    setEditingOfferId(offer.id);
    setTitle(offer.title);
    setDiscount(offer.discount_label);
    setDescription(offer.description);
    setCategory(offer.category);
    setRegion(offer.region);
    setPetType(offer.pet_types.length === 1 ? offer.pet_types[0] : "all");
    setPetBreeds(offer.pet_breeds);
    setPetSizes(offer.pet_sizes);
    setPetLifeStages(offer.pet_life_stages);
    setPointsCost(String(offer.points_cost));
    setMinimumSpend(offer.minimum_spend ?? "");
    setClaimLimit(offer.claim_limit == null ? "" : String(offer.claim_limit));
    setPromoted(offer.promoted);
    setStartsAt(localDateTimeInput(offer.starts_at));
    setEndsAt(localDateTimeInput(offer.ends_at));
    setError("");
    setNotice("Editing this offer. Changes to a live offer must be reviewed before they appear to customers.");
  };

  const cancelOfferEdit = () => {
    setEditingOfferId(null); setTitle(""); setDiscount(""); setDescription(""); setPointsCost("0"); setMinimumSpend(""); setClaimLimit("");
    setRegion(""); setCategory("grooming"); setPetType("all"); setPetBreeds([]); setPetSizes([]); setPetLifeStages([]); setStartsAt(""); setEndsAt(""); setPromoted(false); setNotice("");
  };

  const uploadOfferImage = async (offerId: number, file?: File) => {
    if (!file) return;
    setSaving(true); setError("");
    try {
      const updated = await uploadPartnerOfferImage(offerId, file);
      setOffers((current) => current.map((offer) => offer.id === updated.id ? updated : offer));
      setNotice(updated.status === "pending_review" ? "Image updated; the offer was sent for review." : "Offer image updated.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not upload the offer image.");
    } finally { setSaving(false); }
  };

  const toggleOffer = async (offer: LocalOfferOut) => {
    setSaving(true); setError("");
    try {
      const status = offer.status === "live" ? "paused" : "live";
      const updated = await updatePartnerOffer(offer.id, {
        title: offer.title,
        description: offer.description,
        category: offer.category,
        discount_label: offer.discount_label,
        minimum_spend: offer.minimum_spend ? Number(offer.minimum_spend) : null,
        points_cost: offer.points_cost,
        region: offer.region,
        pet_types: offer.pet_types,
        pet_breeds: offer.pet_breeds,
        pet_sizes: offer.pet_sizes,
        pet_life_stages: offer.pet_life_stages,
        claim_limit: offer.claim_limit ?? null,
        starts_at: offer.starts_at,
        ends_at: offer.ends_at,
        status,
        promoted: offer.promoted,
      });
      setOffers((current) => current.map((item) => item.id === updated.id ? updated : item));
      setNotice(status === "paused" ? "Offer paused." : updated.status === "pending_review" ? "Offer resubmitted for review." : "Offer resumed.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not update this offer.");
    } finally { setSaving(false); }
  };

  return (
    <div className="min-h-[calc(100vh-64px)] w-full bg-[#633479] px-[calc(20*var(--px393))] pb-[calc(112*var(--px393))] pt-[calc(8*var(--px393))] sm:px-5 sm:pb-28 sm:pt-2">
      <AccountContentContainer>
        <div className="space-y-4">
          <Link to="/groomer/menu" className="inline-flex items-center gap-2 text-xs font-bold text-[#E9DDF0]"><ArrowLeft className="size-4" />Back to menu</Link>
          <header className="flex flex-wrap items-start justify-between gap-3">
            <div><p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#E9DDF0]"><Megaphone className="size-4" />Partner tools</p><h1 className="font-comfortaa text-2xl font-bold text-white sm:text-3xl">Promotions & Boost Credits</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[#E9DDF0]">Share useful services and offers with local pet families. Your existing at-your-door booking flow stays separate.</p></div>
            <button type="button" onClick={() => void refresh()} disabled={loading} aria-label="Refresh partner tools" className="rounded-lg border border-white/30 p-2 text-white disabled:opacity-50"><RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} /></button>
          </header>
          {notice && <p role="status" className="rounded-lg bg-[#F1F8F1] px-4 py-3 text-sm text-[#416B4A]">{notice}</p>}
          {error && <p role="alert" className="rounded-lg bg-[#FFF5F1] px-4 py-3 text-sm text-[#9B4E35]">{error}</p>}
          {loading ? <p className="rounded-xl bg-white p-8 text-center text-sm text-[#718174]">Loading partner tools…</p> : <>
            <form onSubmit={(event) => void savePartnerDetails(event)} className="grid gap-3 rounded-2xl border border-white/15 bg-white p-4 sm:grid-cols-3 sm:items-end">
              <label className="block text-xs font-semibold text-[#5F5264]">Public business name<input required maxLength={160} value={partnerName} onChange={(event) => setPartnerName(event.target.value)} className="mt-1 block w-full rounded-lg border border-[#DED5E3] px-3 py-2.5 text-sm font-normal" /></label>
              <label className="block text-xs font-semibold text-[#5F5264]">Contact email<input required type="email" maxLength={254} value={partnerEmail} onChange={(event) => setPartnerEmail(event.target.value)} className="mt-1 block w-full rounded-lg border border-[#DED5E3] px-3 py-2.5 text-sm font-normal" /></label>
              <div className="flex gap-2"><label className="block min-w-0 flex-1 text-xs font-semibold text-[#5F5264]">Service area<input maxLength={255} value={partnerAddress} onChange={(event) => setPartnerAddress(event.target.value)} className="mt-1 block w-full rounded-lg border border-[#DED5E3] px-3 py-2.5 text-sm font-normal" /></label><button type="submit" disabled={saving} className="self-end rounded-lg border border-[#D9CDE1] px-3 py-2.5 text-xs font-bold text-[#633479] disabled:opacity-50">Save</button></div>
            </form>
            <section className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
              <article className="rounded-2xl border border-white/15 bg-white p-5">
                <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#633479]"><Gift className="size-4" />Partner Boost Credits</p>
                <h2 className="mt-3 font-comfortaa text-3xl font-bold text-[#432254]">{boost?.balance ?? 0}</h2>
                <p className="mt-2 text-sm leading-6 text-[#6C6071]">1 credit = one eligible pet-parent account seeing a promoted offer once. The same account and offer count once per 30 days.</p>
                <p className="mt-3 rounded-lg bg-[#FAF7FB] p-3 text-xs leading-5 text-[#6C6071]">Earn credits from completed grooming reports and qualifying referrals. Credits are for Mutopia promotion only; no cash value.</p>
                <div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={() => void copyInvite("owners")} className="inline-flex items-center gap-2 rounded-lg border border-[#D9CDE1] px-3 py-2 text-xs font-bold text-[#633479]"><Copy className="size-4" />Invite pet parents</button><button type="button" onClick={() => void copyInvite("partners")} className="inline-flex items-center gap-2 rounded-lg border border-[#D9CDE1] px-3 py-2 text-xs font-bold text-[#633479]"><Copy className="size-4" />Invite a partner</button></div>
                <PartnerBoostPurchasePanel balance={boost} onPaid={async () => setBoost(await getPartnerBoostBalance())} />
                <PartnerReferralProgress theme="purple" />
                <p className="mt-3 text-[11px] text-[#847A88]">{profile?.business_name}</p>
              </article>
              <form onSubmit={(event) => void publishOffer(event)} className="space-y-3 rounded-2xl border border-white/15 bg-white p-5">
                <div><h2 className="font-comfortaa text-lg font-bold text-[#432254]">{editingOfferId ? "Edit local offer" : "Publish a local offer"}</h2><p className="mt-1 text-xs leading-5 text-[#6C6071]">Offers can be for grooming, products, activities, or another service.</p></div>
                <label className="block text-xs font-semibold text-[#5F5264]">Offer title<input required maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} className="mt-1 block w-full rounded-lg border border-[#DED5E3] px-3 py-2.5 text-sm font-normal" /></label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-xs font-semibold text-[#5F5264]">Discount or offer<input required maxLength={80} value={discount} onChange={(event) => setDiscount(event.target.value)} placeholder="$5 off or 10% off" className="mt-1 block w-full rounded-lg border border-[#DED5E3] px-3 py-2.5 text-sm font-normal" /></label>
                  <label className="block text-xs font-semibold text-[#5F5264]">Category<select value={category} onChange={(event) => setCategory(event.target.value)} className="mt-1 block w-full rounded-lg border border-[#DED5E3] bg-white px-3 py-2.5 text-sm font-normal"><option value="grooming">Grooming</option><option value="food">Food & treats</option><option value="supplies">Pet supplies</option><option value="activity">Activity or event</option><option value="service">Other service</option></select></label>
                  <div className="sm:col-span-2"><OfferAudienceFields theme="purple" petType={petType} onPetTypeChange={(value) => { setPetType(value); setPetBreeds([]); if (value === "other") setPetSizes([]); }} breeds={petBreeds} onBreedsChange={setPetBreeds} sizes={petSizes} onSizesChange={setPetSizes} lifeStages={petLifeStages} onLifeStagesChange={setPetLifeStages} /></div>
                  <label className="block text-xs font-semibold text-[#5F5264]">Local area<input maxLength={120} value={region} onChange={(event) => setRegion(event.target.value)} placeholder="Metro Vancouver" className="mt-1 block w-full rounded-lg border border-[#DED5E3] px-3 py-2.5 text-sm font-normal" /></label>
                  <label className="block text-xs font-semibold text-[#5F5264]">Paw Points to redeem<input type="number" min="0" step="1" value={pointsCost} onChange={(event) => setPointsCost(event.target.value)} className="mt-1 block w-full rounded-lg border border-[#DED5E3] px-3 py-2.5 text-sm font-normal" /></label>
                  <label className="block text-xs font-semibold text-[#5F5264]">Claim limit (optional)<input type="number" min="1" max="1000000" value={claimLimit} onChange={(event) => setClaimLimit(event.target.value)} placeholder="Unlimited" className="mt-1 block w-full rounded-lg border border-[#DED5E3] px-3 py-2.5 text-sm font-normal" /></label>
                  <div className="grid grid-cols-2 gap-2"><label className="block text-xs font-semibold text-[#5F5264]">Starts<input type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} className="mt-1 block w-full rounded-lg border border-[#DED5E3] px-2 py-2.5 text-xs font-normal" /></label><label className="block text-xs font-semibold text-[#5F5264]">Ends<input type="datetime-local" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} className="mt-1 block w-full rounded-lg border border-[#DED5E3] px-2 py-2.5 text-xs font-normal" /></label></div>
                </div>
                <label className="block text-xs font-semibold text-[#5F5264]">Offer details<textarea rows={3} maxLength={4000} value={description} onChange={(event) => setDescription(event.target.value)} className="mt-1 block w-full rounded-lg border border-[#DED5E3] px-3 py-2.5 text-sm font-normal" /></label>
                <label className="flex items-start gap-2 rounded-lg bg-[#FAF7FB] p-3 text-xs leading-5 text-[#5F5264]"><input type="checkbox" checked={promoted} onChange={(event) => setPromoted(event.target.checked)} className="mt-0.5" />Promote this offer using Boost Credits ({boost?.balance ?? 0} available)</label>
                <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-[#633479] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60"><Plus className="size-4" />{saving ? "Saving…" : editingOfferId ? "Save changes" : "Publish offer"}</button>{editingOfferId && <button type="button" onClick={cancelOfferEdit} className="ml-2 rounded-lg border border-[#DED5E3] px-4 py-2.5 text-sm font-bold text-[#633479]">Cancel edit</button>}
              </form>
            </section>
            <section className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
              <div className="space-y-3"><h2 className="font-comfortaa text-lg font-bold text-white">Your offers</h2>{offers.length ? offers.map((offer) => <article key={offer.id} className="rounded-xl border border-white/15 bg-white p-4">{offer.image_url && <img src={offer.image_url} alt="" className="mb-3 aspect-[16/7] w-full rounded-lg object-cover" />}<div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-comfortaa text-sm font-bold text-[#432254]">{offer.title}</h3><p className="mt-1 text-xs text-[#633479]">{offer.discount_label} · {offer.status.replace("_", " ")}</p><p className="mt-2 text-xs text-[#6C6071]">{offer.metrics?.unique_reach ?? 0} reached · {offer.metrics?.claims ?? 0} claimed · {offer.metrics?.redemptions ?? 0} used</p>{offer.claim_limit != null && <p className="mt-1 text-xs font-semibold text-[#633479]">Claim limit: {offer.claim_limit} · {offer.remaining_claims ?? 0} left</p>}{offer.moderation_note && <p className="mt-1 max-w-md text-xs text-[#9B4E35]">Review note: {offer.moderation_note}</p>}</div><button type="button" onClick={() => editOffer(offer)} className="rounded-lg border border-[#D9CDE1] px-3 py-2 text-xs font-bold text-[#633479]">Edit</button><label className="inline-flex cursor-pointer items-center rounded-lg border border-[#D9CDE1] px-3 py-2 text-xs font-bold text-[#633479]">{offer.image_url ? "Replace image" : "Upload image"}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={saving} onChange={(event) => void uploadOfferImage(offer.id, event.currentTarget.files?.[0])} className="sr-only" /></label><button type="button" onClick={() => void toggleOffer(offer)} disabled={saving || offer.status === "ended" || offer.status === "pending_review"} className="rounded-lg border border-[#D9CDE1] px-3 py-2 text-xs font-bold text-[#633479] disabled:opacity-50">{offer.status === "pending_review" ? "Under review" : offer.status === "rejected" ? "Resubmit" : offer.status === "paused" ? "Resume" : offer.status === "live" ? "Pause" : "Submit for review"}</button></div></article>) : <p className="rounded-xl border border-dashed border-white/30 p-6 text-sm text-[#E9DDF0]">Your published offers will appear here.</p>}</div>
              <div className="space-y-3"><h2 className="font-comfortaa text-lg font-bold text-white">Credit activity</h2>{boost?.items.length ? boost.items.map((item) => <article key={item.id} className="flex justify-between gap-3 rounded-xl bg-white p-3 text-xs"><span className="text-[#6C6071]">{item.description}<span className="mt-1 block text-[10px]">{new Date(item.created_at).toLocaleDateString()}</span></span><strong className={item.credits_delta > 0 ? "text-[#3F7652]" : "text-[#9B4E35]"}>{item.credits_delta > 0 ? "+" : ""}{item.credits_delta}</strong></article>) : <p className="rounded-xl bg-white/10 p-4 text-sm text-[#E9DDF0]">Credits earned from service reports and referrals will appear here.</p>}</div>
            </section>
          </>}
        </div>
      </AccountContentContainer>
    </div>
  );
}
