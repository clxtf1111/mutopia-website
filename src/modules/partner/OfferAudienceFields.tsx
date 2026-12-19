import { useEffect, useMemo, useState } from "react";
import { getPetBreeds, type PetBreedOut } from "@/lib/api";

type Props = {
  petType: string;
  onPetTypeChange: (value: string) => void;
  breeds: string[];
  onBreedsChange: (value: string[]) => void;
  sizes: string[];
  onSizesChange: (value: string[]) => void;
  lifeStages: string[];
  onLifeStagesChange: (value: string[]) => void;
  theme?: "green" | "purple";
};

const sizes = [
  { id: "small", label: "Small" },
  { id: "medium", label: "Medium" },
  { id: "large", label: "Large" },
];
const lifeStages = [
  { id: "young", label: "Under 1 year" },
  { id: "adult", label: "1–7 years" },
  { id: "senior", label: "8+ years" },
];

function toggleValue(values: string[], value: string, change: (next: string[]) => void) {
  change(values.includes(value) ? values.filter((item) => item !== value) : [...values, value]);
}

export default function OfferAudienceFields({ petType, onPetTypeChange, breeds, onBreedsChange, sizes: selectedSizes, onSizesChange, lifeStages: selectedStages, onLifeStagesChange, theme = "green" }: Props) {
  const [breedList, setBreedList] = useState<PetBreedOut[]>([]);
  const [breedLoadFailed, setBreedLoadFailed] = useState(false);
  const [breedSearch, setBreedSearch] = useState("");
  const isPurple = theme === "purple";
  const titleClass = isPurple ? "text-[#5F5264]" : "text-[#58715D]";
  const controlClass = isPurple ? "border-[#DED5E3]" : "border-[#D8E8D9]";
  const selectedBreedOptions = useMemo(() => {
    const filtered = petType === "other"
      ? []
      : petType === "dog" || petType === "cat"
      ? breedList.filter((item) => item.pet_type === petType)
      : breedList;
    return Array.from(new Set(filtered.map((item) => item.breed))).sort((a, b) => a.localeCompare(b));
  }, [breedList, petType]);
  const filteredBreedOptions = useMemo(() => {
    const visibleMatches = selectedBreedOptions.filter((breed) => breed.toLowerCase().includes(breedSearch.trim().toLowerCase())).slice(0, 40);
    return Array.from(new Set([...breeds.filter((breed) => selectedBreedOptions.includes(breed)), ...visibleMatches]));
  }, [breedSearch, breeds, selectedBreedOptions]);

  useEffect(() => {
    let active = true;
    getPetBreeds().then((items) => {
      if (active) setBreedList(items);
    }).catch(() => {
      if (active) setBreedLoadFailed(true);
    });
    return () => { active = false; };
  }, []);

  return (
    <div className="space-y-3 rounded-xl border border-dashed border-[#D8E8D9] bg-[#FAFCFA] p-3">
      <p className={`text-xs font-bold ${titleClass}`}>Who is this offer for?</p>
      <label className={`block text-xs font-semibold ${titleClass}`}>Pet type
        <select value={petType} onChange={(event) => onPetTypeChange(event.target.value)} className={`mt-1 block w-full rounded-lg border ${controlClass} bg-white px-3 py-2.5 text-sm font-normal`}>
          <option value="all">All pets</option><option value="dog">Dogs</option><option value="cat">Cats</option><option value="other">Other pets</option>
        </select>
      </label>
      <label className={`block text-xs font-semibold ${titleClass}`}>Breed (optional)
        <input type="search" disabled={petType === "other"} value={breedSearch} onChange={(event) => setBreedSearch(event.target.value)} placeholder={petType === "other" ? "Not available for other pets" : "Search breeds"} className={`mt-1 block w-full rounded-lg border ${controlClass} bg-white px-3 py-2 text-sm font-normal disabled:bg-gray-100`} />
        {petType !== "other" && <div className={`mt-1 max-h-36 overflow-y-auto rounded-lg border ${controlClass} bg-white p-1`}>
          {filteredBreedOptions.length ? filteredBreedOptions.map((breed) => <label key={breed} className="flex min-h-9 items-center gap-2 rounded px-2 py-1 text-sm font-normal text-[#66796A] hover:bg-[#F7FBF7]"><input type="checkbox" checked={breeds.includes(breed)} onChange={() => toggleValue(breeds, breed, onBreedsChange)} />{breed}</label>) : <p className="px-2 py-2 text-xs font-normal text-[#829184]">No breeds match that search.</p>}
        </div>}
        <span className="mt-1 block font-normal text-[#7A887B]">{petType === "other" ? "Breed targeting is not available for other pets yet." : `${breeds.length} selected from Mutopia’s saved list. Search to find other breeds.`}</span>
        {breedLoadFailed && <span className="mt-1 block font-normal text-[#9B4E35]">The breed list could not load. You can still publish without a breed filter.</span>}
      </label>
      <fieldset>
        <legend className={`text-xs font-semibold ${titleClass}`}>Size (optional)</legend>
        <div className="mt-2 flex flex-wrap gap-2">{sizes.map((item) => <label key={item.id} className={`flex items-center gap-1.5 rounded-full border ${controlClass} bg-white px-2.5 py-1.5 text-xs text-[#66796A]`}><input type="checkbox" disabled={petType === "other"} checked={selectedSizes.includes(item.id)} onChange={() => toggleValue(selectedSizes, item.id, onSizesChange)} />{item.label}</label>)}</div>
        <p className="mt-1 text-[11px] text-[#7A887B]">{petType === "other" ? "Size matching is available for dogs and cats." : "Estimated from saved weight. Dog: small ≤10 kg, medium ≤25 kg, large >25 kg. Cat: small ≤4 kg, medium ≤7 kg, large >7 kg."}</p>
      </fieldset>
      <fieldset>
        <legend className={`text-xs font-semibold ${titleClass}`}>Age (optional)</legend>
        <div className="mt-2 flex flex-wrap gap-2">{lifeStages.map((item) => <label key={item.id} className={`flex items-center gap-1.5 rounded-full border ${controlClass} bg-white px-2.5 py-1.5 text-xs text-[#66796A]`}><input type="checkbox" checked={selectedStages.includes(item.id)} onChange={() => toggleValue(selectedStages, item.id, onLifeStagesChange)} />{item.label}</label>)}</div>
      </fieldset>
    </div>
  );
}
