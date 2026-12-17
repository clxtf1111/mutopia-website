import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuthStore } from "@/components/auth/authStore";
import { useAccountStore } from "@/components/account/accountStore";
import { OrangeButton, BrownOutlineButton } from "@/components/common";
import { createStoreVisit, type StoreVisitOut } from "@/lib/api";

async function generateQRDataURI(text: string): Promise<string> {
  const QRCode = await import("qrcode");
  return QRCode.toDataURL(text, {
    width: 280,
    margin: 2,
    color: { dark: "#4a3c2a", light: "#ffffff" },
  });
}

export default function StoreQR() {
  const navigate = useNavigate();
  const userInfo = useAuthStore((state) => state.userInfo);
  const { pets, isLoadingPets, fetchPets } = useAccountStore();
  const [selectedPetId, setSelectedPetId] = useState<number | "">("");
  const [visit, setVisit] = useState<StoreVisitOut | null>(null);
  const [qrDataURI, setQrDataURI] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (userInfo?.id) void fetchPets({ force: true });
  }, [userInfo?.id, fetchPets]);

  useEffect(() => {
    if (pets.length && (selectedPetId === "" || !pets.some((pet) => pet.id === selectedPetId))) {
      setSelectedPetId(pets[0].id);
    }
  }, [pets, selectedPetId]);

  const visitURL = visit?.visit_token
    ? `${window.location.origin}/grooming/check-in?token=${encodeURIComponent(visit.visit_token)}`
    : "";

  useEffect(() => {
    if (!visitURL) {
      setQrDataURI(null);
      return;
    }
    let cancelled = false;
    generateQRDataURI(visitURL)
      .then((uri) => {
        if (!cancelled) setQrDataURI(uri);
      })
      .catch(() => toast.error("Could not generate the QR code."));
    return () => {
      cancelled = true;
    };
  }, [visitURL]);

  const createVisitCode = async () => {
    if (typeof selectedPetId !== "number") return;
    setIsCreating(true);
    setVisit(null);
    try {
      const created = await createStoreVisit({ pet_id: selectedPetId });
      setVisit(created);
    } catch {
      toast.error("Could not create a store visit code. Please try again.");
    } finally {
      setIsCreating(false);
    }
  };

  const copyLink = async () => {
    if (!visitURL) return;
    try {
      await navigator.clipboard.writeText(visitURL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy the link.");
    }
  };

  if (!userInfo?.id) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-6 px-4">
        <h2 className="font-comfortaa text-[22px] font-bold text-[#4a3c2a]">In-Store Grooming Report</h2>
        <p className="max-w-[360px] text-center text-[14px] text-[#64748B]">
          Sign in as the pet owner to create a QR code linked to one of your pets.
        </p>
        <OrangeButton onClick={() => navigate("/?login=1")}>Log In / Sign Up</OrangeButton>
      </div>
    );
  }

  return (
    <div className="flex min-h-[60vh] flex-col items-center gap-6 px-4 py-10">
      <div className="flex max-w-[460px] flex-col items-center gap-2 text-center">
        <h2 className="font-comfortaa text-[22px] font-bold text-[#4a3c2a]">In-Store Grooming Report</h2>
        <p className="text-[14px] text-[#64748B]">
          Choose the pet. The salon can scan this one-visit code and complete the grooming report without creating an account.
        </p>
      </div>

      {isLoadingPets ? (
        <p className="text-[14px] text-[#64748B]">Loading your pets…</p>
      ) : pets.length === 0 ? (
        <div className="flex max-w-[380px] flex-col items-center gap-4 rounded-[16px] border border-[#E5E7EB] bg-white p-6 text-center">
          <p className="text-[14px] text-[#64748B]">Add a pet to your account before creating a store visit code.</p>
          <OrangeButton onClick={() => navigate("/account/pets")}>Go to My Pets</OrangeButton>
        </div>
      ) : (
        <div className="flex w-full max-w-[420px] flex-col gap-4">
          <label className="flex flex-col gap-2 text-[13px] font-medium text-[#4a3c2a]">
            Pet
            <select
              value={selectedPetId}
              onChange={(event) => {
                setSelectedPetId(Number(event.target.value));
                setVisit(null);
              }}
              className="w-full rounded-[10px] border border-[rgba(0,0,0,0.15)] bg-white px-4 py-3 text-[15px] outline-none focus:border-[#82AA7B]"
            >
              {pets.map((pet) => (
                <option key={pet.id} value={pet.id}>{pet.name}</option>
              ))}
            </select>
          </label>

          {!visit ? (
            <OrangeButton onClick={() => void createVisitCode()} loading={isCreating}>
              Create Store QR Code
            </OrangeButton>
          ) : (
            <>
              <div className="flex flex-col items-center gap-3 rounded-[16px] border border-[rgba(0,0,0,0.1)] bg-white p-6 shadow-sm">
                {qrDataURI ? (
                  <img src={qrDataURI} alt={`Store visit QR code for ${visit.pet_name}`} className="h-[280px] w-[280px]" />
                ) : (
                  <div className="h-[280px] w-[280px] animate-pulse rounded-[8px] bg-[#f4f2ec]" />
                )}
                <p className="text-[14px] text-[#64748B]">
                  This code is linked to <span className="font-semibold text-[#4a3c2a]">{visit.pet_name}</span> and expires in 24 hours.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-3">
                <BrownOutlineButton onClick={() => void copyLink()}>{copied ? "Copied!" : "Copy Link"}</BrownOutlineButton>
                <BrownOutlineButton onClick={() => void createVisitCode()} loading={isCreating}>Create New Code</BrownOutlineButton>
                <OrangeButton onClick={() => navigate("/account/dashboard")}>Back to Dashboard</OrangeButton>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
