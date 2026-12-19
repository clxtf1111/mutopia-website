import { create } from "zustand";
import {
  getAddresses,
  getStores,
  getPetBreeds,
  getServices,
  getAddOns,
  getMembershipPlans,
  getMyCoupons,
  type MeOut,
  type AddressOut,
  type AddressIn,
  type StoreLocationOut,
  type PetPayload,
  type PetBreedOut,
  type ServiceOut,
  type AddOnOut,
  type MembershipPlanOut,
  type CouponOut,
  type CouponPageOut,
  type BookingSubmitIn,
  type BookingDetailOut,
  type TimeSlotIn,
} from "@/lib/api";
import { getCouponType, getGeneralCouponCategory } from "@/lib/couponUtils";
import { normalizeCanadianPostalCode } from "@/lib/postalCode";
import { isNewMembershipPurchase } from "@/lib/pricing";
import { useAuthStore } from "@/components/auth/authStore";
import { useAccountStore } from "@/components/account/accountStore";

let servicesRequestId = 0;

// 与后端枚举保持一致
export type ServiceType = "mobile" | "in_store" | "in_home";
export type PetType = "dog" | "cat" | "other";
export type CoatCondition = "not_matted" | "matted" | "severely_matted";
export type Behavior = "friendly" | "anxious" | "hard_to_handle" | "senior_pets";
export type GroomingFrequency = "weekly" | "bi_weekly" | "monthly" | "occasionally";
export type WeightUnit = "kg" | "lbs"; // 与后端体重单位保持一致
export type Gender = "male" | "female" | "unknown"; // 与后端枚举一致
export type ServicePackage = "premium-bath" | "full-grooming";

interface BookingState {
  // Step management
  currentStep: number;
  setCurrentStep: (step: number) => void;
  nextStep: () => void;
  previousStep: () => void;

  // Step 1: Form data
  address: string;
  serviceType: ServiceType;
  city: string;
  province: string;
  postCode: string;
  selectedServiceAreaId: number | null;
  selectedMobileVanServiceAmount: number;
  selectedSafetyInsuranceAmount: number;
  selectedAddressId: number | null; // 选中的地址 ID
  selectedStoreId: number | null; // 选中的门店 ID（用于 in_store 服务）
  addresses: AddressOut[]; // 用户已保存的地址列表
  isLoadingAddresses: boolean; // 是否正在加载地址列表
  stores: StoreLocationOut[]; // 门店列表

  // Step 2: Pet information - 使用与 API 一致的字段名称
  petName: string; // 对应 API: name
  selectedPetId: number | null; // 选择已有宠物（可选）
  petType: PetType; // 对应 API: pet_type
  breed: string; // 对应 API: breed
  isMixedBreed: boolean; // 对应 API: mixed_breed
  precisePetType: string; // 对应 API: precise_type
  dateOfBirth: string; // 对应 API: birthday (YYYY-MM format)
  gender: Gender | ""; // 对应 API: gender
  weight: string; // 对应 API: weight_value (需要转换为 number)
  weightUnit: WeightUnit; // 对应 API: weight_unit
  coatCondition: CoatCondition | ""; // 对应 API: coat_condition
  approveShave: boolean | null; // 对应 API: approve_shave
  behavior: Behavior | ""; // 对应 API: behavior
  groomingFrequency: GroomingFrequency | ""; // 对应 API: grooming_frequency
  petPhoto: File | null; // 对应 API: photos (数组) - 保留用于 UI 显示
  referenceStyles: File[]; // 对应 API: reference_photos (数组) - 保留用于 UI 显示
  photoIds: number[]; // 上传后的宠物照片 ID 列表
  referencePhotoIds: number[]; // 上传后的参考照片 ID 列表
  photoUrls: string[]; // 上传后的宠物照片 URL 列表（相对路径）
  referencePhotoUrls: string[]; // 上传后的参考照片 URL 列表（相对路径）
  specialNotes: string; // 对应 API: special_notes

  // Step 3: Service package and add-ons
  servicePackage: ServicePackage | ""; // 保持向后兼容，但实际使用 serviceId
  serviceId: number | null; // 实际的服务 ID（从 API 获取）
  addOns: number[]; // Array of add-on IDs (changed from string[] to number[])

  // UI state
  isLoginModalOpen: boolean;

  // User info (loaded from API)
  // userInfo is now managed by authStore, we keep this for backward compatibility
  // but it will be synced from authStore
  userInfo: MeOut | null;
  isLoadingUserInfo: boolean;

  // Pet breeds (loaded from API)
  petBreeds: PetBreedOut[];
  isLoadingBreeds: boolean;

  // Services (loaded from API)
  services: ServiceOut[];
  isLoadingServices: boolean;

  // Add-ons (loaded from API)
  addOnsList: AddOnOut[];
  isLoadingAddOns: boolean;

  // Membership plans (loaded from API)
  membershipPlans: MembershipPlanOut[];
  isLoadingMembershipPlans: boolean;

  // Coupons (loaded from API)
  coupons: CouponOut[];
  isLoadingCoupons: boolean;
  selectedCouponIds: number[]; // Array of selected coupon IDs
  hasHandledNonCashCouponDefaults: boolean;

  // Step 4: Membership and discount options
  useMembership: boolean; // Maps to open_membership in API
  membershipPlanId: number | null; // Maps to membership_plan_id in API
  useMembershipDiscount: boolean; // Maps to use_special_coupon or use_official_coupon
  useCashCoupon: boolean; // Maps to use_official_coupon
  cashCouponCount: number;
  couponType: "cash" | "invite" | null; // Type of coupon to use: cash credit or invite credit

  // Step 5: Date and time slots
  selectedTimeSlots: TimeSlotIn[]; // Changed to match API format

  // Additional fields
  notes: string; // Additional notes for booking

  // Editing an unpaid booking
  editingBookingId: number | null;
  editingOrderCode: string | null;
  editingOriginalPayload: string | null;
  editingHasExistingMembershipBenefit: boolean;
  editingTaxMembership: boolean;

  // Actions
  setAddress: (address: string) => void;
  setServiceType: (serviceType: ServiceType) => void;
  setCity: (city: string) => void;
  setProvince: (province: string) => void;
  setPostCode: (postCode: string) => void;
  setSelectedServiceAreaId: (id: number | null) => void;
  setSelectedServiceAreaPricing: (mobileVanServiceAmount: number, safetyInsuranceAmount: number) => void;
  setSelectedAddressId: (id: number | null) => void;
  setSelectedStoreId: (id: number | null) => void;
  loadAddresses: () => Promise<void>;
  loadStores: () => Promise<void>;
  setPetName: (name: string) => void;
  setSelectedPetId: (id: number | null) => void;
  setPetType: (type: PetType) => void;
  setBreed: (breed: string) => void;
  setIsMixedBreed: (isMixed: boolean) => void;
  setPrecisePetType: (type: string) => void;
  setDateOfBirth: (date: string) => void;
  setGender: (gender: Gender | "") => void;
  setWeight: (weight: string) => void;
  setWeightUnit: (unit: WeightUnit) => void;
  setCoatCondition: (condition: CoatCondition | "") => void;
  setApproveShave: (value: boolean | null) => void;
  setBehavior: (behavior: Behavior | "") => void;
  setGroomingFrequency: (frequency: GroomingFrequency | "") => void;
  setPetPhoto: (file: File | null) => void;
  setReferenceStyles: (files: File[]) => void;
  setPhotoIds: (ids: number[]) => void;
  setReferencePhotoIds: (ids: number[]) => void;
  setPhotoUrls: (urls: string[]) => void;
  setReferencePhotoUrls: (urls: string[]) => void;
  setSpecialNotes: (notes: string) => void;
  setServicePackage: (pkg: ServicePackage | "") => void;
  setAddOns: (addOns: number[]) => void;
  toggleAddOn: (addOnId: number) => void;
  setIsLoginModalOpen: (isOpen: boolean) => void;
  loadUserInfo: () => Promise<void>;
  loadPetBreeds: () => Promise<void>;
  loadServices: () => Promise<void>;
  loadAddOns: () => Promise<void>;
  loadMembershipPlans: () => Promise<void>;
  loadCoupons: () => Promise<void>;
  setSelectedCouponIds: (ids: number[]) => void;
  toggleCoupon: (couponId: number) => void;
  setUseMembership: (value: boolean) => void;
  setMembershipPlanId: (id: number | null) => void;
  setUseMembershipDiscount: (value: boolean) => void;
  declineMembershipDiscount: () => void;
  setUseCashCoupon: (value: boolean) => void;
  setCouponType: (type: "cash" | "invite" | null) => void;
  setServiceId: (id: number | null) => void;
  setSelectedTimeSlots: (slots: TimeSlotIn[]) => void;
  setNotes: (notes: string) => void;
  getPetPayload: () => PetPayload; // 转换为 PetPayload 格式
  getAddressPayload: () => AddressIn; // 转换为 AddressIn 格式
  getBookingSubmitPayload: () => BookingSubmitIn; // 转换为 BookingSubmitIn 格式
  loadBookingDetailForEdit: (detail: BookingDetailOut) => void;
  clearEditingBooking: () => void;
  reset: () => void;
  hasUnsavedChanges: () => boolean;
}

function withoutCashCoupons(selectedIds: number[], coupons: CouponOut[]): number[] {
  const cashCouponIds = new Set(coupons
    .filter((coupon) => getCouponType(coupon) === "general" && getGeneralCouponCategory(coupon) === "cash")
    .map((coupon) => coupon.id));
  return selectedIds.filter((id) => id > 0 && !cashCouponIds.has(id));
}

function getStringValue(record: Record<string, unknown>, keys: string[], fallback = ""): string {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value;
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return fallback;
}

function getNumberValue(record: Record<string, unknown>, keys: string[]): number | null {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim()) {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return null;
}

function getBooleanValue(record: Record<string, unknown>, keys: string[], fallback = false): boolean {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "boolean") return value;
  }
  return fallback;
}

function getRecordValue(record: Record<string, unknown>, key: string): Record<string, unknown> {
  const value = record[key];
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function normalizeServiceType(value: string): ServiceType {
  if (value === "in_store" || value === "in_home" || value === "mobile") return value;
  return "mobile";
}

function normalizePetType(value: string): PetType {
  if (value === "dog" || value === "cat" || value === "other") return value;
  return "dog";
}

function normalizeWeightUnit(value: string): WeightUnit {
  return value === "kg" ? "kg" : "lbs";
}

function inferServicePackage(name: string): ServicePackage | "" {
  const normalized = name.toLowerCase();
  if (normalized.includes("full")) return "full-grooming";
  if (normalized.includes("bath") || normalized.includes("premium")) return "premium-bath";
  return "";
}

function findServiceIdForPackage(
  services: ServiceOut[],
  servicePackage: ServicePackage | ""
): number | null {
  if (!servicePackage) return null;

  const matchedService = services.find((service) => inferServicePackage(service.name) === servicePackage);
  return matchedService?.id ?? null;
}

function normalizeTimeSlots(slots?: Record<string, unknown>[]): TimeSlotIn[] {
  return (
    slots
      ?.map((slot) => {
        const date = getStringValue(slot, ["date"]);
        const slotId = getStringValue(slot, ["slot"]);
        return date && slotId ? { date, slot: slotId } : null;
      })
      .filter((slot): slot is TimeSlotIn => Boolean(slot)) ?? []
  );
}

const initialState = {
  currentStep: 1,
  address: "",
  serviceType: "mobile" as ServiceType,
  city: "",
  province: "",
  postCode: "",
  selectedServiceAreaId: null as number | null,
  selectedMobileVanServiceAmount: 0,
  selectedSafetyInsuranceAmount: 0,
  selectedAddressId: null as number | null,
  selectedStoreId: null as number | null,
  addresses: [] as AddressOut[],
  isLoadingAddresses: false,
  stores: [] as StoreLocationOut[],
  petName: "",
  selectedPetId: null as number | null,
  petType: "dog" as PetType,
  breed: "",
  isMixedBreed: false,
  precisePetType: "",
  dateOfBirth: "",
  gender: "" as Gender | "",
  weight: "",
  weightUnit: "lbs" as WeightUnit, // 后端默认使用 kg
  coatCondition: "" as CoatCondition | "",
  approveShave: null as boolean | null,
  behavior: "" as Behavior | "",
  groomingFrequency: "" as GroomingFrequency | "",
  petPhoto: null as File | null,
  referenceStyles: [] as File[],
  photoIds: [] as number[],
  referencePhotoIds: [] as number[],
  photoUrls: [] as string[],
  referencePhotoUrls: [] as string[],
  specialNotes: "",
  servicePackage: "" as ServicePackage | "",
  serviceId: null as number | null,
  addOns: [] as number[],
  isLoginModalOpen: false,
  userInfo: null as MeOut | null,
  isLoadingUserInfo: false,
  petBreeds: [] as PetBreedOut[],
  isLoadingBreeds: false,
  services: [] as ServiceOut[],
  isLoadingServices: false,
  addOnsList: [] as AddOnOut[],
  isLoadingAddOns: false,
  membershipPlans: [] as MembershipPlanOut[],
  isLoadingMembershipPlans: false,
  coupons: [] as CouponOut[],
  isLoadingCoupons: false,
  selectedCouponIds: [] as number[],
  hasHandledNonCashCouponDefaults: false,
  useMembership: false,
  membershipPlanId: null as number | null,
  useMembershipDiscount: true,
  useCashCoupon: true,
  cashCouponCount: 0,
  couponType: null as "cash" | "invite" | null,
  selectedTimeSlots: [] as TimeSlotIn[],
  notes: "",
  editingBookingId: null as number | null,
  editingOrderCode: null as string | null,
  editingOriginalPayload: null as string | null,
  editingHasExistingMembershipBenefit: false,
  editingTaxMembership: true,
};

export const useBookingStore = create<BookingState>((set) => ({
  ...initialState,

  setCurrentStep: (step) => set({ currentStep: step }),

  nextStep: () =>
    set((state) => {
      const nextStep = Math.min(state.currentStep + 1, 6);
      if (nextStep !== state.currentStep) {
        window.scrollTo({ top: 0, behavior: "instant" });
      }
      return { currentStep: nextStep };
    }),

  previousStep: () =>
    set((state) => {
      const previousStep = Math.max(state.currentStep - 1, 1);
      if (previousStep !== state.currentStep) {
        window.scrollTo({ top: 0, behavior: "instant" });
      }
      return { currentStep: previousStep };
    }),

  setAddress: (address) => set({ address }),

  setServiceType: (serviceType) => set({ serviceType }),

  setCity: (city) => set({ city }),

  setProvince: (province) => set({ province }),

  setPostCode: (postCode) => set({ postCode }),

  setSelectedServiceAreaId: (id) => set({ selectedServiceAreaId: id }),

  setSelectedServiceAreaPricing: (mobileVanServiceAmount, safetyInsuranceAmount) =>
    set({
      selectedMobileVanServiceAmount: mobileVanServiceAmount,
      selectedSafetyInsuranceAmount: safetyInsuranceAmount,
    }),

  setSelectedAddressId: (id) =>
    set((state) => {
      const selectedAddress = state.addresses.find((addr) => addr.id === id);
      if (selectedAddress) {
        return {
          selectedServiceAreaId: selectedAddress.service_area_id ?? null,
          selectedMobileVanServiceAmount: Number(selectedAddress.mobile_van_service_amount ?? 0),
          selectedSafetyInsuranceAmount: Number(selectedAddress.safety_insurance_amount ?? 0),
          selectedAddressId: id,
          address: selectedAddress.address,
          city: selectedAddress.city,
          province: selectedAddress.province,
          postCode: selectedAddress.postal_code,
        };
      }
      return { selectedAddressId: id, selectedMobileVanServiceAmount: 0, selectedSafetyInsuranceAmount: 0 };
    }),

  setSelectedStoreId: (id) =>
    set((state) => {
      const selectedStore = state.stores.find((store) => store.id === id);
      if (selectedStore) {
        return {
          selectedServiceAreaId: null,
          selectedMobileVanServiceAmount: 0,
          selectedSafetyInsuranceAmount: 0,
          selectedStoreId: id,
          address: selectedStore.address,
          city: selectedStore.city,
          province: selectedStore.province,
          postCode: selectedStore.postal_code,
        };
      }
      return { selectedStoreId: id };
    }),

  loadAddresses: async () => {
    const state = useBookingStore.getState();
    // 如果已经在加载中，则不再请求（防止重复调用）
    if (state.isLoadingAddresses) {
      return;
    }
    try {
      set({ isLoadingAddresses: true });
      const response = await getAddresses();
      const addresses = response.items;
      set({ addresses, isLoadingAddresses: false });
      // 如果有默认地址，自动选择
      const defaultAddress = addresses.find((addr) => addr.is_default);
      const current = useBookingStore.getState();
      if (defaultAddress && current.selectedAddressId === null &&
          (!current.address || (current.address === current.userInfo?.address && !current.city && !current.postCode))) {
        useBookingStore.getState().setSelectedAddressId(defaultAddress.id);
      }
    } catch (error) {
      console.error("Failed to load addresses:", error);
      set({ addresses: [], isLoadingAddresses: false });
    }
  },

  loadStores: async () => {
    try {
      const stores = await getStores();
      set({ stores });
    } catch (error) {
      console.error("Failed to load stores:", error);
      set({ stores: [] });
    }
  },

  setPetName: (name) => set({ petName: name }),
  setSelectedPetId: (id) => set({ selectedPetId: id }),

  setPetType: (type) => set({ petType: type }),

  setBreed: (breed) => set({ breed }),

  setIsMixedBreed: (isMixed) => set({ isMixedBreed: isMixed }),

  setPrecisePetType: (type) => set({ precisePetType: type }),

  setDateOfBirth: (date) => set({ dateOfBirth: date }),

  setGender: (gender) => set({ gender }),

  setWeight: (weight) => set({ weight }),

  setWeightUnit: (unit) => set({ weightUnit: unit }),

  setCoatCondition: (condition) => set({ coatCondition: condition }),

  setApproveShave: (value) => set({ approveShave: value }),

  setBehavior: (behavior) => set({ behavior }),

  setGroomingFrequency: (frequency) => set({ groomingFrequency: frequency }),

  setPetPhoto: (file) => set({ petPhoto: file }),

  setReferenceStyles: (files) => set({ referenceStyles: files }),

  setPhotoIds: (ids) => set({ photoIds: ids }),

  setReferencePhotoIds: (ids) => set({ referencePhotoIds: ids }),

  setPhotoUrls: (urls) => set({ photoUrls: urls }),

  setReferencePhotoUrls: (urls) => set({ referencePhotoUrls: urls }),

  setSpecialNotes: (notes) => set({ specialNotes: notes }),

  setServicePackage: (pkg) => set({ servicePackage: pkg }),

  setAddOns: (addOns) => set({ addOns }),

  toggleAddOn: (addOnId) =>
    set((state) => {
      const currentAddOns = state.addOns;
      const isSelected = currentAddOns.includes(addOnId);
      return {
        addOns: isSelected
          ? currentAddOns.filter((id) => id !== addOnId)
          : [...currentAddOns, addOnId],
      };
    }),

  setNotes: (notes) => set({ notes }),

  setMembershipPlanId: (id) => set({ membershipPlanId: id }),

  setIsLoginModalOpen: (isLoginModalOpen) => set({ isLoginModalOpen }),

  // 将 bookingStore 中的宠物信息转换为 PetPayload（用于提交预约）
  getPetPayload: (): PetPayload => {
    const state = useBookingStore.getState();
    const weightValue = state.weight ? parseFloat(state.weight) : null;
    
    return {
      id: state.selectedPetId ?? undefined,
      name: state.petName,
      pet_type: state.petType,
      breed: state.breed || null,
      mixed_breed: state.isMixedBreed,
      precise_type: state.precisePetType || null,
      birthday: state.dateOfBirth || null,
      gender: state.gender || null,
      weight_value: weightValue,
      weight_unit: state.weightUnit,
      coat_condition: state.coatCondition || null,
      approve_shave: state.approveShave ?? false,
      behavior: state.behavior || null,
      grooming_frequency: state.groomingFrequency || null,
      special_notes: state.specialNotes || null,
      photo_ids: state.photoIds.length > 0 ? state.photoIds : undefined,
      reference_photo_ids: state.referencePhotoIds.length > 0 ? state.referencePhotoIds : undefined,
    };
  },

  // 将 bookingStore 中的地址信息转换为 AddressIn（用于提交预约）
  getAddressPayload: (): AddressIn => {
    const state = useBookingStore.getState();
    
    // 如果选择了已保存的地址，使用该地址
    if (state.selectedAddressId) {
      const selectedAddress = state.addresses.find((addr) => addr.id === state.selectedAddressId);
      if (selectedAddress) {
        return {
          id: selectedAddress.id,
          service_area_id: selectedAddress.service_area_id ?? null,
          address: selectedAddress.address,
          city: selectedAddress.city,
          province: selectedAddress.province,
          postal_code: selectedAddress.postal_code,
          service_type: selectedAddress.service_type,
        };
      }
    }
    
    // 如果选择了门店，使用门店地址
    if (state.selectedStoreId) {
      const selectedStore = state.stores.find((store) => store.id === state.selectedStoreId);
      if (selectedStore) {
      return {
        id: null,
        service_area_id: null,
        address: selectedStore.address,
        city: selectedStore.city,
        province: selectedStore.province,
          postal_code: selectedStore.postal_code,
          service_type: state.serviceType,
        };
      }
    }
    
    // 否则使用手动输入的地址
    return {
      id: null,
      service_area_id: state.selectedServiceAreaId,
      address: state.address,
      city: state.city,
      province: state.province,
      postal_code: normalizeCanadianPostalCode(state.postCode),
      service_type: state.serviceType,
    };
  },

  // 将 bookingStore 中的所有信息转换为 BookingSubmitIn（用于提交预约）
  getBookingSubmitPayload: (): BookingSubmitIn => {
    const state = useBookingStore.getState();
    const weightValue = state.weight ? parseFloat(state.weight) : null;
    
    // Determine coupon usage based on selected coupons
    // Real coupons supply the server flags; a new membership gift is virtual.
    const selectedRealCoupons = state.coupons.filter(
      (c) => state.selectedCouponIds.includes(c.id) && c.id > 0 && c.status === "active"
    );
    
    // Check if any special gift coupons are selected (category: "gift" or type: "gift")
    const isMember = useAccountStore.getState().membershipInfo?.is_member ?? (state.userInfo?.is_member === true);
    const useGiftCoupon = (isNewMembershipPurchase(state.useMembership, isMember || state.editingHasExistingMembershipBenefit) && state.selectedCouponIds.some((id) => id < 0)) || selectedRealCoupons.some(
      (c) => c.category === "gift" || c.type === "gift" || c.type === "membership_gift"
    );
    
    // Check if any birthday coupons are selected (category: "birthday" or type: "birthday")
    const useBirthdayCoupon = selectedRealCoupons.some(
      (c) => c.category === "birthday" || c.type === "birthday"
    );
    
    // Check if any custom coupons are selected (category: "custom" or type: "custom")
    const useCustomCoupon = selectedRealCoupons.some(
      (c) => c.category === "custom" || c.type === "custom"
    );
    
    console.log('[Booking Submit] Coupon flags:', {
      selectedCouponIds: state.selectedCouponIds,
      selectedRealCoupons: selectedRealCoupons.map(c => ({ id: c.id, category: c.category, type: c.type })),
      useGiftCoupon,
      useBirthdayCoupon,
      useCustomCoupon,
    });
    
    return {
      service_id: state.serviceId!,
      add_on_ids: state.addOns,
      weight_value: weightValue,
      weight_unit: state.weightUnit,
      membership_plan_id: state.membershipPlanId,
      open_membership: state.useMembership,
      use_membership_discount: state.useMembershipDiscount,
      use_gift_coupon: useGiftCoupon,
      use_birthday_coupon: useBirthdayCoupon,
      use_custom_coupon: useCustomCoupon,
      selected_coupon_ids: state.selectedCouponIds,
      address: useBookingStore.getState().getAddressPayload(),
      pet: useBookingStore.getState().getPetPayload(),
      preferred_time_slots: state.selectedTimeSlots,
      notes: state.notes,
      store_id: state.serviceType === "in_store" ? state.selectedStoreId : null,
    };
  },

  loadBookingDetailForEdit: (detail) => {
    const addressSnapshot = (detail.address_snapshot as Record<string, unknown> | undefined) ?? {};
    const petSnapshot = (detail.pet_snapshot as Record<string, unknown> | undefined) ?? {};
    const packageSnapshot = (detail.package_snapshot as Record<string, unknown> | undefined) ?? {};
    const membershipSnapshot = (detail.membership_snapshot as Record<string, unknown> | undefined) ?? {};
    const pricingSnapshot = (detail.pricing_snapshot as Record<string, unknown> | undefined) ?? {};
    const couponSnapshot = (detail.coupon_snapshot as Record<string, unknown> | undefined) ?? {};
    const serviceType = normalizeServiceType(getStringValue(addressSnapshot, ["service_type"], getStringValue(packageSnapshot, ["service_type", "type"], "mobile")));
    const serviceId = getNumberValue(packageSnapshot, ["service_id", "id", "package_id"]);
    const packageName = getStringValue(packageSnapshot, ["name", "label"]);
    const addOns = (detail.addons_snapshot ?? [])
      .map((addon) => getNumberValue(addon, ["id", "add_on_id", "addon_id"]))
      .filter((id): id is number => id !== null);
    const usedCouponIds = Array.isArray(couponSnapshot.used_coupon_ids)
      ? couponSnapshot.used_coupon_ids.filter((id): id is number => typeof id === "number")
      : [];
    const couponId = getNumberValue(couponSnapshot, ["id", "coupon_id"]);
    const selectedCouponIds = usedCouponIds.length > 0 ? usedCouponIds : couponId ? [couponId] : [];
    if (membershipSnapshot.virtual_membership_coupon_used === true && !membershipSnapshot.membership_id) {
      selectedCouponIds.push(-1);
    }
    const membershipPlanId = getNumberValue(membershipSnapshot, ["plan_id", "membership_plan_id", "id"]);
    const membershipId = getNumberValue(membershipSnapshot, ["membership_id"]);
    const isNewMembership = getBooleanValue(membershipSnapshot, ["is_new"]);
    const hasExistingMembershipBenefit = (membershipPlanId !== null || membershipId !== null) && !isNewMembership;
    const storeSnapshot = getRecordValue(addressSnapshot, "store");
    const selectedStoreId = getNumberValue(addressSnapshot, ["store_id"]) ?? getNumberValue(storeSnapshot, ["id"]);

    set({
      currentStep: 6,
      editingBookingId: detail.id,
      editingTaxMembership: pricingSnapshot.tax_membership === true,
      editingOrderCode: detail.order_code ?? null,
      editingOriginalPayload: null,
      editingHasExistingMembershipBenefit: hasExistingMembershipBenefit,
      address: getStringValue(addressSnapshot, ["address"]),
      city: getStringValue(addressSnapshot, ["city"]),
      province: getStringValue(addressSnapshot, ["province"]),
      postCode: getStringValue(addressSnapshot, ["postal_code", "post_code"]),
      serviceType,
      selectedServiceAreaId: getNumberValue(addressSnapshot, ["service_area_id"]),
      selectedMobileVanServiceAmount: getNumberValue(addressSnapshot, ["mobile_van_service_amount"]) ?? 0,
      selectedSafetyInsuranceAmount: getNumberValue(addressSnapshot, ["safety_insurance_amount"]) ?? 0,
      selectedAddressId: getNumberValue(addressSnapshot, ["id", "address_id"]),
      selectedStoreId: serviceType === "in_store" ? selectedStoreId : null,
      petName: getStringValue(petSnapshot, ["name"]),
      selectedPetId: getNumberValue(petSnapshot, ["id", "pet_id"]),
      petType: normalizePetType(getStringValue(petSnapshot, ["pet_type"], "dog")),
      breed: getStringValue(petSnapshot, ["breed"]),
      isMixedBreed: getBooleanValue(petSnapshot, ["mixed_breed", "is_mixed_breed"]),
      precisePetType: getStringValue(petSnapshot, ["precise_type"]),
      dateOfBirth: getStringValue(petSnapshot, ["birthday", "date_of_birth"]),
      gender: getStringValue(petSnapshot, ["gender"]) as Gender | "",
      weight: getStringValue(petSnapshot, ["weight_value", "weight"]),
      weightUnit: normalizeWeightUnit(getStringValue(petSnapshot, ["weight_unit"], "lbs")),
      coatCondition: getStringValue(petSnapshot, ["coat_condition"]) as CoatCondition | "",
      approveShave: typeof petSnapshot.approve_shave === "boolean" ? petSnapshot.approve_shave : null,
      behavior: getStringValue(petSnapshot, ["behavior"]) as Behavior | "",
      groomingFrequency: getStringValue(petSnapshot, ["grooming_frequency"]) as GroomingFrequency | "",
      specialNotes: getStringValue(petSnapshot, ["special_notes"]),
      photoIds: Array.isArray(petSnapshot.photo_ids) ? petSnapshot.photo_ids.filter((id): id is number => typeof id === "number") : [],
      referencePhotoIds: Array.isArray(petSnapshot.reference_photo_ids)
        ? petSnapshot.reference_photo_ids.filter((id): id is number => typeof id === "number")
        : [],
      photoUrls: Array.isArray(petSnapshot.photos) ? petSnapshot.photos.filter((url): url is string => typeof url === "string") : [],
      referencePhotoUrls: Array.isArray(petSnapshot.reference_photos)
        ? petSnapshot.reference_photos.filter((url): url is string => typeof url === "string")
        : [],
      serviceId,
      servicePackage: inferServicePackage(packageName),
      addOns,
      useMembership: isNewMembership,
      membershipPlanId,
      selectedCouponIds,
      useCashCoupon: selectedCouponIds.length > 0,
      useMembershipDiscount: pricingSnapshot.use_membership_discount !== false && (selectedCouponIds.length > 0 || membershipPlanId !== null),
      couponType: selectedCouponIds.length > 0 ? "cash" : null,
      selectedTimeSlots: normalizeTimeSlots(detail.preferred_time_slots),
      notes: detail.notes ?? "",
    });

    set({
      editingOriginalPayload: JSON.stringify(useBookingStore.getState().getBookingSubmitPayload()),
    });
  },

  clearEditingBooking: () =>
    set({
      editingBookingId: null,
      editingOrderCode: null,
      editingOriginalPayload: null,
      editingHasExistingMembershipBenefit: false,
      editingTaxMembership: true,
    }),

  loadUserInfo: async () => {
    const state = useBookingStore.getState();
    // 如果已经在加载中或已有数据，则不再请求（防止重复调用）
    if (state.isLoadingUserInfo || state.userInfo !== null) {
      return;
    }
    try {
      set({ isLoadingUserInfo: true });
      // Get user info from authStore (set by LoginModalContent after login)
      const info = useAuthStore.getState().userInfo;
      console.log("[BookingStore] loadUserInfo -> authStore.userInfo:", info);
      if (info) {
        set({ userInfo: info, isLoadingUserInfo: false });
        // Auto-fill address if available
        if (info.address && !state.address && state.selectedAddressId === null && state.editingBookingId === null) {
          set({ address: info.address });
        }
      } else {
        // If userInfo is not in authStore, it means user hasn't logged in yet
        set({ userInfo: null, isLoadingUserInfo: false });
      }
    } catch (error) {
      console.error("Failed to load user info:", error);
      set({ userInfo: null, isLoadingUserInfo: false });
    }
  },

  loadPetBreeds: async () => {
    const state = useBookingStore.getState();
    // 如果已经在加载中或已有数据，则不再请求
    if (state.isLoadingBreeds || state.petBreeds.length > 0) {
      return;
    }
    try {
      set({ isLoadingBreeds: true });
      const breeds = await getPetBreeds();
      set({ petBreeds: breeds, isLoadingBreeds: false });
    } catch (error) {
      console.error("Failed to load pet breeds:", error);
      set({ petBreeds: [], isLoadingBreeds: false });
    }
  },

  loadServices: async () => {
    const state = useBookingStore.getState();
    const requestId = ++servicesRequestId;
    try {
      set({ isLoadingServices: true });
      const weight = state.weight.trim();
      const services = await getServices({
        pet_type: state.petType,
        breed: state.breed.trim() || undefined,
        weight: weight || undefined,
        weight_unit: weight ? state.weightUnit : undefined,
        service_area_id: state.selectedServiceAreaId,
      });
      const currentState = useBookingStore.getState();
      // If the area/pet selection changed while this request was in flight,
      // ignore the stale response and let the newer request own the state.
      if (requestId !== servicesRequestId) return;
      const preselectedServiceId = currentState.serviceId
        ?? findServiceIdForPackage(services, currentState.servicePackage);
      const servicesWithAreaPricing = services.map((service) => ({
        ...service,
        mobile_van_service_amount: Number(service.mobile_van_service_amount ?? 0) > 0
          ? service.mobile_van_service_amount
          : currentState.selectedMobileVanServiceAmount,
        safety_insurance_amount: Number(service.safety_insurance_amount ?? 0) > 0
          ? service.safety_insurance_amount
          : currentState.selectedSafetyInsuranceAmount,
      }));

      set({
        services: servicesWithAreaPricing,
        serviceId: preselectedServiceId,
        isLoadingServices: false,
      });
    } catch (error) {
      console.error("Failed to load services:", error);
      if (requestId === servicesRequestId) {
        set({ services: [], isLoadingServices: false });
      }
    }
  },

  loadAddOns: async () => {
    const state = useBookingStore.getState();
    // 如果已经在加载中或已有数据，则不再请求
    if (state.isLoadingAddOns || state.addOnsList.length > 0) {
      return;
    }
    try {
      set({ isLoadingAddOns: true });
      const addOns = await getAddOns();
      set({ addOnsList: addOns, isLoadingAddOns: false });
    } catch (error) {
      console.error("Failed to load add-ons:", error);
      set({ addOnsList: [], isLoadingAddOns: false });
    }
  },

  loadMembershipPlans: async () => {
    const state = useBookingStore.getState();
    // 如果已经在加载中或已有数据，则不再请求
    if (state.isLoadingMembershipPlans || state.membershipPlans.length > 0) {
      return;
    }
    try {
      set({ isLoadingMembershipPlans: true });
      const plans = await getMembershipPlans();
      set({ membershipPlans: plans, isLoadingMembershipPlans: false });
    } catch (error) {
      console.error("Failed to load membership plans:", error);
      set({ membershipPlans: [], isLoadingMembershipPlans: false });
    }
  },

  loadCoupons: async () => {
    const userId = useAuthStore.getState().userInfo?.id;
    if (!userId) return;
    const state = useBookingStore.getState();
    // 如果已经在加载中，则不再请求
    if (state.isLoadingCoupons) {
      return;
    }
    // 如果已经有优惠券数据，不再请求（除非需要刷新）
    if (state.coupons.length > 0) {
      return;
    }
    try {
      set({ isLoadingCoupons: true });
      const categories = ["cash", "special"] as const;
      const responses = await Promise.all(
        categories.map((category) =>
          getMyCoupons({ page: 1, page_size: 50, category })
            .catch((error) => {
              console.error(`Failed to load coupons for category ${category}:`, error);
              return { items: [], total: 0, page: 1, page_size: 50 } as CouponPageOut;
            })
        )
      );
      const mergedMap = new Map<number, CouponOut>();
      responses.forEach((response) => {
        response.items.forEach((coupon) => {
          mergedMap.set(coupon.id, coupon);
        });
      });
      const coupons = Array.from(mergedMap.values());
      console.log("Loaded coupons by category:", coupons);
      if (useAuthStore.getState().userInfo?.id === userId) {
        set((booking) => ({
          coupons,
          isLoadingCoupons: false,
          // An edited booking can hold coupon IDs before its coupon list arrives.
          selectedCouponIds: booking.editingBookingId !== null && !booking.useCashCoupon
            ? withoutCashCoupons(booking.selectedCouponIds, coupons)
            : booking.selectedCouponIds,
        }));
      }
    } catch (error) {
      console.error("Failed to load coupons:", error);
      if (useAuthStore.getState().userInfo?.id === userId) {
        set({ coupons: [], isLoadingCoupons: false });
      }
    }
  },

  setSelectedCouponIds: (ids) => set({ selectedCouponIds: ids }),

  toggleCoupon: (couponId) =>
    set((state) => {
      const isSelected = state.selectedCouponIds.includes(couponId);
      if (isSelected) {
        return {
          selectedCouponIds: state.selectedCouponIds.filter((id) => id !== couponId),
        };
      } else {
        return {
          selectedCouponIds: [...state.selectedCouponIds, couponId],
        };
      }
    }),

  setUseMembership: (value) => set({ useMembership: value }),
  setUseMembershipDiscount: (value) => set({ useMembershipDiscount: value }),
  declineMembershipDiscount: () => set((state) => ({
    useMembership: false,
    membershipPlanId: state.useMembership ? null : state.membershipPlanId,
    useMembershipDiscount: false,
    useCashCoupon: false,
    selectedCouponIds: [],
    hasHandledNonCashCouponDefaults: true,
  })),
  setUseCashCoupon: (value) => set((state) => {
    if (value) return { useCashCoupon: true };

    return {
      useCashCoupon: false,
      selectedCouponIds: withoutCashCoupons(state.selectedCouponIds, state.coupons),
    };
  }),
  setCouponType: (type) => {
    set({ couponType: type, useCashCoupon: type !== null });
  },

  setServiceId: (id) => set({ serviceId: id }),

  setSelectedTimeSlots: (slots) => set({ selectedTimeSlots: slots }),

  reset: () => set(initialState),

  hasUnsavedChanges: (): boolean => {
    const state = useBookingStore.getState();
    if (state.editingOriginalPayload !== null) {
      const original = JSON.parse(state.editingOriginalPayload) as BookingSubmitIn;
      const current = state.getBookingSubmitPayload();
      // These flags depend on coupons loaded after the saved booking is opened.
      const comparable = {
        ...current,
        use_gift_coupon: original.use_gift_coupon,
        use_birthday_coupon: original.use_birthday_coupon,
        use_custom_coupon: original.use_custom_coupon,
      };
      return state.editingOriginalPayload !== JSON.stringify(comparable) ||
        state.petPhoto !== null || state.referenceStyles.length > 0;
    }

    const defaultAddress = state.addresses.find((address) => address.is_default);
    const hasAddressData: boolean = state.address !== (defaultAddress?.address ?? state.userInfo?.address ?? "") ||
      state.city !== (defaultAddress?.city ?? "") ||
      (state.province !== "" && state.province !== (defaultAddress?.province ?? "BC")) ||
      state.postCode !== (defaultAddress?.postal_code ?? "") ||
      state.selectedAddressId !== (defaultAddress?.id ?? null) ||
      state.selectedStoreId !== null;
    
    const hasPetData: boolean = state.petName !== "" ||
      state.selectedPetId !== null ||
      state.petType !== initialState.petType ||
      state.breed !== "" ||
      state.isMixedBreed ||
      state.precisePetType !== "" ||
      state.dateOfBirth !== "" ||
      state.gender !== "" ||
      state.weight !== "" ||
      state.weightUnit !== initialState.weightUnit ||
      state.coatCondition !== "" ||
      state.approveShave !== null ||
      state.behavior !== "" ||
      state.groomingFrequency !== "" ||
      state.petPhoto !== null ||
      state.referenceStyles.length > 0 ||
      state.photoIds.length > 0 ||
      state.referencePhotoIds.length > 0 ||
      state.photoUrls.length > 0 ||
      state.referencePhotoUrls.length > 0 ||
      state.specialNotes !== "";
    
    const hasServiceData: boolean = state.serviceType !== initialState.serviceType ||
      state.servicePackage !== "" ||
      state.serviceId !== null ||
      state.addOns.length > 0 ||
      state.selectedTimeSlots.length > 0 ||
      state.notes !== "";
    
    const hasMembershipData: boolean = state.useMembership ||
      state.membershipPlanId !== null ||
      state.useMembershipDiscount !== initialState.useMembershipDiscount ||
      state.useCashCoupon !== initialState.useCashCoupon ||
      state.couponType !== null ||
      state.selectedCouponIds.length > 0;
    
    return hasAddressData || hasPetData || hasServiceData || hasMembershipData;
  },
}));

useAuthStore.subscribe((state, previous) => {
  if (previous.userInfo && state.userInfo?.id !== previous.userInfo.id) {
    useBookingStore.setState((booking) => ({
      userInfo: null,
      coupons: [],
      selectedCouponIds: [],
      isLoadingCoupons: false,
      hasHandledNonCashCouponDefaults: !booking.useMembershipDiscount && booking.hasHandledNonCashCouponDefaults,
    }));
  }
});
