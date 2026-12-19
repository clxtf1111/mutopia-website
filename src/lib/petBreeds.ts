import type { PetType } from "@/components/booking/bookingStore";
import type { PetBreedOut } from "@/lib/api";

export function getPetBreedOptions(petType: PetType, breeds: PetBreedOut[]): string[] {
  return breeds
    .filter((breed) => breed.pet_type === petType)
    .map((breed) => breed.breed)
    .sort();
}
