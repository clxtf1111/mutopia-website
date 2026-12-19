import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, CreditCard, Gift } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { createPartnerBoostPurchase, getPartnerBoostPurchase, type PartnerBoostBalanceOut } from "@/lib/api";

type Props = {
  balance: PartnerBoostBalanceOut | null;
  onPaid: () => void | Promise<void>;
};

export default function PartnerBoostPurchasePanel({ balance, onPaid }: Props) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [packId, setPackId] = useState<number | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const onPaidRef = useRef(onPaid);
  const purchaseId = Number(searchParams.get("boost_purchase")) || null;
  const wasCancelled = searchParams.get("boost_cancelled") === "1";
  const packs = balance?.packs ?? [];

  useEffect(() => { onPaidRef.current = onPaid; }, [onPaid]);
  useEffect(() => {
    if (packs.length && (packId == null || !packs.some((pack) => pack.id === packId))) setPackId(packs[0].id);
  }, [packs, packId]);

  useEffect(() => {
    if (wasCancelled) {
      setNotice("Checkout was cancelled. No Boost Credits were added.");
      const next = new URLSearchParams(searchParams);
      next.delete("boost_cancelled");
      setSearchParams(next, { replace: true });
    }
  }, [wasCancelled, searchParams, setSearchParams]);

  useEffect(() => {
    if (!purchaseId) return;
    let active = true;
    const clearReturnParameter = () => {
      const next = new URLSearchParams(window.location.search);
      next.delete("boost_purchase");
      const query = next.toString();
      window.history.replaceState({}, "", `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`);
    };
    const checkPurchase = async () => {
      setNotice("Checking your Stripe payment…");
      try {
        for (let attempt = 0; attempt < 8 && active; attempt += 1) {
          const purchase = await getPartnerBoostPurchase(purchaseId);
          if (!active) return;
          if (purchase.status === "paid") {
            setNotice(`${purchase.credits.toLocaleString()} Boost Credits were added to your balance.`);
            clearReturnParameter();
            await onPaidRef.current();
            return;
          }
          if (["expired", "failed", "review"].includes(purchase.status)) {
            setError("The payment is not confirmed. Your Boost balance has not changed.");
            clearReturnParameter();
            return;
          }
          await new Promise((resolve) => window.setTimeout(resolve, 1500));
        }
        if (active) {
          setNotice("Payment is still processing. Your balance updates after Stripe confirms it; refresh this page in a moment.");
          clearReturnParameter();
        }
      } catch (purchaseError) {
        if (active) setError(purchaseError instanceof Error ? purchaseError.message : "Could not check the payment status.");
      }
    };
    void checkPurchase();
    return () => { active = false; };
  }, [purchaseId]);

  const beginPurchase = async () => {
    if (!packId) return;
    setStarting(true);
    setError("");
    setNotice("");
    try {
      const result = await createPartnerBoostPurchase(packId, window.crypto.randomUUID());
      if (result.url) window.location.assign(result.url);
      else if (result.status === "paid") {
        setNotice("This purchase is already confirmed.");
        await onPaidRef.current();
      } else setNotice("Stripe is confirming this payment. Your balance will update shortly.");
    } catch (purchaseError) {
      setError(purchaseError instanceof Error ? purchaseError.message : "Could not start Stripe checkout.");
    } finally {
      setStarting(false);
    }
  };

  return <section className="rounded-xl border border-[#D8E8D9] bg-[#FBFDFB] p-4" aria-labelledby="boost-purchase-title">
    <h3 id="boost-purchase-title" className="flex items-center gap-2 font-comfortaa text-sm font-bold text-[#315B42]"><CreditCard className="size-4" aria-hidden="true" />Add Boost Credits</h3>
    {notice && <p role="status" className="mt-3 rounded-lg bg-[#F1F8F1] px-3 py-2 text-xs leading-5 text-[#416B4A]">{notice}</p>}
    {error && <p role="alert" className="mt-3 rounded-lg bg-[#FFF5F1] px-3 py-2 text-xs leading-5 text-[#9B4E35]">{error}</p>}
    {balance?.checkout_enabled ? <>
      <p className="mt-2 text-xs leading-5 text-[#718174]">Choose a package. Applicable tax is calculated by Stripe at checkout.</p>
      {packs.length ? <>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">{packs.map((pack) => <button key={pack.id} type="button" onClick={() => setPackId(pack.id)} aria-pressed={packId === pack.id} className={`rounded-lg border p-3 text-left transition-colors ${packId === pack.id ? "border-[#6E9A74] bg-[#F1F8F1]" : "border-[#E1EAE1] bg-white hover:border-[#A9C8AD]"}`}><span className="block text-xs font-bold text-[#315B42]">{pack.name}</span><span className="mt-1 block text-sm font-semibold text-[#526B57]">{pack.credits.toLocaleString()} credits</span><span className="mt-1 block text-xs text-[#718174]">C${Number(pack.price).toFixed(2)}</span></button>)}</div>
        <button type="button" disabled={starting || !packId} onClick={() => void beginPurchase()} className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#3F7652] px-3 py-2.5 text-xs font-bold text-white disabled:cursor-wait disabled:opacity-60"><Gift className="size-4" aria-hidden="true" />{starting ? "Opening checkout…" : "Continue to secure checkout"}<ArrowUpRight className="size-3.5" aria-hidden="true" /></button>
      </> : <p className="mt-3 text-xs text-[#718174]">No Boost packages are available right now.</p>}
    </> : <p className="mt-2 text-xs leading-5 text-[#718174]">Paid top-ups are not available yet. Earn credits through verified partner activity and referrals.</p>}
  </section>;
}
