import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuthStore } from "@/components/auth/authStore";
import { useAccountStore } from "@/components/account/accountStore";
import { OrangeButton, BrownOutlineButton } from "@/components/common";
import { createPet, createStoreVisit, getPetBreeds, type PetBreedOut, type StoreVisitOut } from "@/lib/api";
import type { Gender, PetType } from "@/components/booking/bookingStore";
import { getPetBreedOptions } from "@/lib/petBreeds";

function getShareableAppOrigin(): string {
  const configuredOrigin = import.meta.env.VITE_PUBLIC_APP_URL?.trim();
  if (configuredOrigin) {
    try {
      return new URL(configuredOrigin).origin;
    } catch {
      // Fall back to the current public host if the optional override is malformed.
    }
  }

  const { hostname, origin } = window.location;
  const isPrivateIpv4 = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|127\.)/.test(hostname);
  const isLocalHost = hostname === "localhost" || hostname.endsWith(".localhost") || hostname === "0.0.0.0";
  return isLocalHost || isPrivateIpv4 || hostname === "::1" ? "https://mutopia.ca" : origin;
}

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
  const [showAddPet, setShowAddPet] = useState(false);
  const [newPetName, setNewPetName] = useState("");
  const [newPetType, setNewPetType] = useState<PetType>("dog");
  const [newPetBreed, setNewPetBreed] = useState("");
  const [newPetIsMixedBreed, setNewPetIsMixedBreed] = useState(false);
  const [newPetPreciseType, setNewPetPreciseType] = useState("");
  const [newPetGender, setNewPetGender] = useState<Gender>("unknown");
  const [newPetBirthday, setNewPetBirthday] = useState("");
  const [isSavingPet, setIsSavingPet] = useState(false);
  const [petBreeds, setPetBreeds] = useState<PetBreedOut[]>([]);
  const [isLoadingBreeds, setIsLoadingBreeds] = useState(false);
  const [breedLoadError, setBreedLoadError] = useState(false);
  const [copied, setCopied] = useState(false);

  const breedOptions = useMemo(() => getPetBreedOptions(newPetType, petBreeds), [newPetType, petBreeds]);

  useEffect(() => {
    if (userInfo?.id) void fetchPets({ force: true });
  }, [userInfo?.id, fetchPets]);

  useEffect(() => {
    let cancelled = false;
    setIsLoadingBreeds(true);
    void getPetBreeds()
      .then((breeds) => {
        if (!cancelled) {
          setPetBreeds(breeds);
          setBreedLoadError(false);
        }
      })
      .catch(() => {
        if (!cancelled) setBreedLoadError(true);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingBreeds(false);
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (pets.length && (selectedPetId === "" || !pets.some((pet) => pet.id === selectedPetId))) {
      setSelectedPetId(pets[0].id);
    }
  }, [pets, selectedPetId]);

  const visitURL = useMemo(() => {
    if (!visit?.visit_token) return "";
    const url = new URL("/grooming/check-in", getShareableAppOrigin());
    url.searchParams.set("token", visit.visit_token);
    return url.toString();
  }, [visit?.visit_token]);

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

  const saveQuickPet = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!newPetName.trim() || (newPetType !== "other" && !newPetBreed.trim()) || (newPetType === "other" && !newPetPreciseType.trim())) {
      toast.error(newPetType === "other" ? "Enter your pet’s name and pet type to continue." : "Enter your pet’s name and choose a breed to continue.");
      return;
    }
    if (newPetType !== "other" && (isLoadingBreeds || breedLoadError || !breedOptions.includes(newPetBreed))) {
      toast.error("Choose a breed from the list before saving.");
      return;
    }
    setIsSavingPet(true);
    try {
      const pet = await createPet({
        name: newPetName.trim(),
        pet_type: newPetType,
        ...(newPetType === "other" ? { precise_type: newPetPreciseType.trim() } : { breed: newPetBreed, mixed_breed: newPetIsMixedBreed }),
        gender: newPetGender,
        birthday: newPetBirthday || null,
      });
      await fetchPets({ force: true });
      setSelectedPetId(pet.id);
      setShowAddPet(false);
      setVisit(null);
      toast.success("Pet profile saved. You can add more details later in My Pets.");
    } catch {
      toast.error("Could not save this pet profile. Please try again.");
    } finally {
      setIsSavingPet(false);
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
      ) : (
        <div className="flex w-full max-w-[420px] flex-col gap-4">
          {pets.length > 0 && !showAddPet && (
            <>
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
              <button type="button" onClick={() => setShowAddPet(true)} className="self-start text-sm font-semibold text-[#3F7652] hover:underline">
                + Add a new pet
              </button>
            </>
          )}

          {(pets.length === 0 || showAddPet) && (
            <form onSubmit={(event) => void saveQuickPet(event)} className="rounded-[16px] border border-[#D8E8D9] bg-white p-5 shadow-sm">
              <h3 className="font-comfortaa text-base font-bold text-[#315B42]">{pets.length === 0 ? "Create a quick pet profile" : "Add another pet"}</h3>
              <p className="mt-1 text-xs leading-5 text-[#718174]">This saves to the same My Pets list. You can fill in the rest of the profile later.</p>
              <div className="mt-4 grid gap-3">
                <label className="text-xs font-semibold text-[#45634D]">Pet name *
                  <input required maxLength={120} value={newPetName} onChange={(event) => setNewPetName(event.target.value)} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal" placeholder="e.g. Coco" />
                </label>
                <label className="text-xs font-semibold text-[#45634D]">Pet type *
                  <select value={newPetType} onChange={(event) => { setNewPetType(event.target.value as PetType); setNewPetBreed(""); }} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] bg-white px-3 py-2.5 text-sm font-normal">
                    <option value="dog">Dog</option><option value="cat">Cat</option><option value="other">Other</option>
                  </select>
                </label>
                {newPetType === "other" ? (
                  <label className="text-xs font-semibold text-[#45634D]">Pet type details *
                    <input required maxLength={100} value={newPetPreciseType} onChange={(event) => setNewPetPreciseType(event.target.value)} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal" placeholder="e.g. Rabbit" />
                  </label>
                ) : (
                  <>
                    <label className="text-xs font-semibold text-[#45634D]">{newPetIsMixedBreed ? "Primary breed *" : "Breed *"}
                      <select required value={newPetBreed} onChange={(event) => setNewPetBreed(event.target.value)} disabled={isLoadingBreeds || breedLoadError || breedOptions.length === 0} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] bg-white px-3 py-2.5 text-sm font-normal disabled:cursor-not-allowed disabled:bg-[#F4F7F4]">
                        <option value="">{isLoadingBreeds ? "Loading breeds…" : breedLoadError ? "Breed list unavailable" : "Select a breed"}</option>
                        {breedOptions.map((breed) => <option key={breed} value={breed}>{breed}</option>)}
                      </select>
                    </label>
                    <label className="flex items-center gap-2 text-xs font-medium text-[#45634D]">
                      <input type="checkbox" checked={newPetIsMixedBreed} onChange={(event) => setNewPetIsMixedBreed(event.target.checked)} className="size-4 accent-[#3F7652]" />
                      Mixed breed
                    </label>
                    {breedLoadError && <p role="alert" className="text-xs text-[#9B4E35]">Could not load the breed list. Refresh this page and try again.</p>}
                    {!isLoadingBreeds && !breedLoadError && breedOptions.length === 0 && <p role="status" className="text-xs text-[#718174]">No breeds are listed for this pet type yet.</p>}
                  </>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs font-semibold text-[#45634D]">Sex
                    <select value={newPetGender} onChange={(event) => setNewPetGender(event.target.value as Gender)} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] bg-white px-3 py-2.5 text-sm font-normal">
                      <option value="unknown">Unknown</option><option value="female">Female</option><option value="male">Male</option>
                    </select>
                  </label>
                  <label className="text-xs font-semibold text-[#45634D]">Birthday <span className="font-normal text-[#829184]">(optional)</span>
                    <input type="date" max={new Date().toISOString().slice(0, 10)} value={newPetBirthday} onChange={(event) => setNewPetBirthday(event.target.value)} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] bg-white px-3 py-2.5 text-sm font-normal" />
                  </label>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-3">
                <button type="submit" disabled={isSavingPet || (newPetType !== "other" && (isLoadingBreeds || breedLoadError || breedOptions.length === 0))} className="rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">{isSavingPet ? "Saving…" : "Save pet and continue"}</button>
                {pets.length > 0 && <button type="button" onClick={() => setShowAddPet(false)} className="rounded-lg border border-[#D8E8D9] px-4 py-2.5 text-sm font-semibold text-[#58715D]">Cancel</button>}
              </div>
            </form>
          )}

          {pets.length > 0 && !showAddPet && !visit ? (
            <OrangeButton onClick={() => void createVisitCode()} loading={isCreating}>
              Create Store QR Code
            </OrangeButton>
          ) : pets.length > 0 && !showAddPet && visit ? (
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
          ) : null}
        </div>
      )}
    </div>
  );
}
