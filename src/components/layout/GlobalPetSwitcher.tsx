import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check, ChevronDown, PawPrint, Pencil, Plus } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAccountStore } from "@/components/account/accountStore";
import { useAuthStore } from "@/components/auth/authStore";
import { buildImageUrl, type PetOut } from "@/lib/api";
import { cn } from "@/components/ui/utils";

function PetAvatar({ pet, size = "sm" }: { pet: PetOut; size?: "xs" | "sm" | "md" }) {
  const photo = pet.primary_photo || pet.photos?.[0];
  const dims = size === "md" ? "size-9" : size === "xs" ? "size-6" : "size-7";
  const iconDims = size === "md" ? "size-4" : size === "xs" ? "size-3" : "size-3.5";

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-white border border-[#D4E2C3] text-[#587538]",
        dims,
      )}
    >
      {photo ? (
        <img src={buildImageUrl(photo)} alt="" className="size-full object-cover" />
      ) : (
        <PawPrint className={iconDims} aria-hidden="true" />
      )}
    </span>
  );
}

interface GlobalPetSwitcherProps {
  variant: "sidebar" | "header";
  className?: string;
}

export function GlobalPetSwitcher({ variant, className }: GlobalPetSwitcherProps) {
  const user = useAuthStore((state) => state.user);
  const pets = useAccountStore((state) => state.pets);
  const activePetId = useAccountStore((state) => state.activePetId);
  const setActivePetId = useAccountStore((state) => state.setActivePetId);
  const isLoadingPets = useAccountStore((state) => state.isLoadingPets);
  const fetchPets = useAccountStore((state) => state.fetchPets);

  useEffect(() => {
    if (!user) return;
    void fetchPets();
  }, [user, fetchPets]);

  const activePet = pets.find((pet) => pet.id === activePetId) ?? pets[0] ?? null;
  const activePetSubtitle = activePet
    ? [activePet.breed, activePet.pet_type].filter(Boolean).join(" · ") || "Pet profile"
    : "";

  if (!activePet && !isLoadingPets) {
    if (variant === "header") {
      return (
        <Link
          to="/account/pets/new"
          className={cn(
            "inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full bg-[#F1F6EB] border border-[#D4E2C3] text-[#587538] font-comfortaa text-[11px] font-bold hover:border-[#587538] transition-colors shrink-0",
            className,
          )}
        >
          <Plus className="size-3.5" aria-hidden="true" />
          <span>Add a pet</span>
        </Link>
      );
    }

    return (
      <div className={cn("pb-4 border-b border-[#F1E8E2]", className)}>
        <p className="px-1 mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[#9A857B]">
          Active Pet
        </p>
        <Link
          to="/account/pets/new"
          className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-2xl bg-[#F1F6EB] border border-dashed border-[#94B46E] hover:border-[#587538] text-[#587538] font-comfortaa text-xs font-semibold transition-colors"
        >
          <Plus className="size-4" aria-hidden="true" />
          <span>Add a pet</span>
        </Link>
      </div>
    );
  }

  return (
    <div className={cn(variant === "sidebar" && "pb-4 border-b border-[#F1E8E2]", className)}>
      {variant === "sidebar" && (
        <p className="px-1 mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[#9A857B]">
          Active Pet
        </p>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          {variant === "sidebar" ? (
            <button
              type="button"
              aria-label={activePet ? `Switch active pet (currently ${activePet.name})` : "Switch active pet"}
              className="w-full flex items-center justify-between gap-2.5 p-2 rounded-2xl bg-[#F1F6EB] border border-[#D4E2C3] hover:border-[#587538] text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {activePet ? (
                  <PetAvatar pet={activePet} size="md" />
                ) : (
                  <span className="size-9 rounded-full bg-white border border-[#D4E2C3] flex items-center justify-center text-[#587538] shrink-0">
                    <PawPrint className="size-4" aria-hidden="true" />
                  </span>
                )}
                <div className="min-w-0">
                  <div className="font-comfortaa text-[13px] font-bold text-[#352D2A] truncate">
                    {activePet ? activePet.name : "Loading pets…"}
                  </div>
                  <div className="text-[11px] text-[#587538] truncate">
                    {activePet ? activePetSubtitle : "Fetching profile"}
                  </div>
                </div>
              </div>
              <ChevronDown className="size-4 text-[#587538] shrink-0 mr-1" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              aria-label={activePet ? `Switch active pet (currently ${activePet.name})` : "Switch active pet"}
              className="inline-flex items-center gap-1.5 pl-1 pr-2.5 py-1 h-8 rounded-full bg-[#F1F6EB] border border-[#D4E2C3] hover:border-[#587538] transition-colors cursor-pointer max-w-[138px]"
            >
              {activePet ? (
                <PetAvatar pet={activePet} size="xs" />
              ) : (
                <span className="size-6 rounded-full bg-white border border-[#D4E2C3] flex items-center justify-center text-[#587538] shrink-0">
                  <PawPrint className="size-3" aria-hidden="true" />
                </span>
              )}
              <span className="font-comfortaa text-xs font-bold text-[#352D2A] truncate">
                {activePet ? activePet.name : "Pets"}
              </span>
              <ChevronDown className="size-3.5 text-[#587538] shrink-0" aria-hidden="true" />
            </button>
          )}
        </DropdownMenuTrigger>

        <DropdownMenuContent
          align={variant === "header" ? "center" : "start"}
          sideOffset={8}
          className="w-60 rounded-2xl border-[#DECFC7] bg-white p-1.5 shadow-xl z-[70]"
        >
          <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#9A857B]">
            Switch pet context
          </div>

          {pets.map((pet) => {
            const selected = activePet?.id === pet.id;
            return (
              <DropdownMenuItem
                key={pet.id}
                onClick={() => setActivePetId(pet.id)}
                className={cn(
                  "flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl cursor-pointer",
                  selected
                    ? "bg-[#F1F6EB] text-[#352D2A] focus:bg-[#F1F6EB]"
                    : "hover:bg-[#FAF7F4] focus:bg-[#FAF7F4]",
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <PetAvatar pet={pet} size="sm" />
                  <div className="min-w-0">
                    <div className="font-comfortaa text-xs font-bold text-[#352D2A] truncate">{pet.name}</div>
                    <div className="text-[11px] text-[#7B665D] truncate">
                      {[pet.breed, pet.pet_type].filter(Boolean).join(" · ") || "Pet profile"}
                    </div>
                  </div>
                </div>
                {selected && <Check className="size-3.5 text-[#587538] shrink-0" aria-hidden="true" />}
              </DropdownMenuItem>
            );
          })}

          <DropdownMenuSeparator className="my-1.5 bg-[#F1E8E2]" />

          {activePet && (
            <DropdownMenuItem asChild>
              <Link
                to={`/account/pets?pet=${activePet.id}&edit=1`}
                className="flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold text-[#8B6357] hover:bg-[#FAF7F4] focus:bg-[#FAF7F4] cursor-pointer"
              >
                <Pencil className="size-3.5" aria-hidden="true" />
                <span>Edit {activePet.name}</span>
              </Link>
            </DropdownMenuItem>
          )}

          <DropdownMenuItem asChild>
            <Link
              to={activePet ? `/account/pets?pet=${activePet.id}` : "/account/pets"}
              className="flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold text-[#8B6357] hover:bg-[#FAF7F4] focus:bg-[#FAF7F4] cursor-pointer"
            >
              <span>Manage Pet Profiles</span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </DropdownMenuItem>

          <DropdownMenuItem asChild>
            <Link
              to="/account/pets/new"
              className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold text-[#587538] hover:bg-[#F1F6EB] focus:bg-[#F1F6EB] cursor-pointer"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              <span>Add a pet</span>
            </Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
