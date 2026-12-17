import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { BrownOutlineButton, OrangeButton } from "@/components/common";
import { Spinner } from "@/components/common/Spinner";
import { getStoreVisit, updateStoreVisit, type StoreVisitOut } from "@/lib/api";

export default function StoreCheckIn() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const navigate = useNavigate();
  const [visit, setVisit] = useState<StoreVisitOut | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [storeName, setStoreName] = useState("");
  const [storeAddress, setStoreAddress] = useState("");
  const [storeEmail, setStoreEmail] = useState("");

  const loadVisit = useCallback(async () => {
    if (!token) return;
    try {
      const result = await getStoreVisit(token);
      if (result.status !== "draft") {
        navigate(`/grooming/check-in/complete?token=${encodeURIComponent(token)}`, { replace: true });
        return;
      }
      setVisit(result);
      setStoreName(result.store_name || "");
      setStoreAddress(result.store_address || "");
      setStoreEmail(result.store_email || "");
    } catch {
      setVisit(null);
    }
  }, [navigate, token]);

  useEffect(() => {
    loadVisit().finally(() => setLoading(false));
  }, [loadVisit]);

  const continueToReport = async () => {
    if (!token || !visit) return;
    if (!storeName.trim()) {
      toast.error("Enter the salon name to continue.");
      return;
    }
    if (!storeEmail.trim()) {
      toast.error("Enter the salon’s contact email to continue.");
      return;
    }
    setSaving(true);
    try {
      await updateStoreVisit(token, {
        store_name: storeName.trim(),
        store_address: storeAddress.trim(),
        store_email: storeEmail.trim(),
      });
      navigate(`/grooming/check-in/inspection?token=${encodeURIComponent(token)}`);
    } catch {
      toast.error("Could not save the salon information. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="flex min-h-[60vh] items-center justify-center"><Spinner /></div>;
  }

  if (!token || !visit) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center">
        <h2 className="font-comfortaa text-[22px] font-bold text-[#4a3c2a]">This visit link is unavailable</h2>
        <p className="max-w-[380px] text-[14px] text-[#64748B]">
          The code may have expired or already been used. Ask the pet owner to create a new QR code.
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-h-[60vh] flex-col items-center gap-5 px-4 py-10">
      <div className="flex max-w-[440px] flex-col items-center gap-2 text-center">
        <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#6A9B6D]">In-store grooming</p>
        <h2 className="font-comfortaa text-[22px] font-bold text-[#4a3c2a]">Start {visit.pet_name}’s report</h2>
        <p className="text-[14px] text-[#64748B]">
          No account is needed. Add the salon details, then record the grooming check and photos.
        </p>
      </div>

      <div className="w-full max-w-[420px] rounded-[16px] border border-[#E5E7EB] bg-white p-5 shadow-sm">
        <label className="mb-4 block text-[13px] font-medium text-[#4a3c2a]">
          Salon name <span className="text-[#DC2626]">*</span>
          <input
            autoComplete="organization"
            value={storeName}
            onChange={(event) => setStoreName(event.target.value)}
            placeholder="e.g. Happy Paws Grooming"
            className="mt-2 w-full rounded-[10px] border border-[rgba(0,0,0,0.12)] px-4 py-3 text-[15px] outline-none focus:border-[#82AA7B]"
          />
        </label>
        <label className="mb-4 block text-[13px] font-medium text-[#4a3c2a]">
          Address <span className="font-normal text-[#94A3B8]">(optional)</span>
          <input
            autoComplete="street-address"
            value={storeAddress}
            onChange={(event) => setStoreAddress(event.target.value)}
            placeholder="Salon address"
            className="mt-2 w-full rounded-[10px] border border-[rgba(0,0,0,0.12)] px-4 py-3 text-[15px] outline-none focus:border-[#82AA7B]"
          />
        </label>
        <label className="block text-[13px] font-medium text-[#4a3c2a]">
          Contact email <span className="text-[#DC2626]">*</span>
          <input
            type="email"
            autoComplete="email"
            required
            value={storeEmail}
            onChange={(event) => setStoreEmail(event.target.value)}
            placeholder="salon@example.com"
            className="mt-2 w-full rounded-[10px] border border-[rgba(0,0,0,0.12)] px-4 py-3 text-[15px] outline-none focus:border-[#82AA7B]"
          />
        </label>
      </div>

      <div className="flex gap-3">
        <BrownOutlineButton onClick={() => navigate("/")}>Cancel</BrownOutlineButton>
        <OrangeButton onClick={() => void continueToReport()} loading={saving}>Continue to grooming check</OrangeButton>
      </div>
    </div>
  );
}
