import { beforeEach, describe, expect, it, vi } from "vitest";
import { useBookingStore } from "./bookingStore";
import { useAuthStore } from "@/components/auth/authStore";
import * as api from "@/lib/api";
import type { BookingDetailOut, MeOut } from "@/lib/api";

const mockUserInfo: MeOut = {
  id: "user-1",
  email: "booking@example.com",
  first_name: "Booking",
  last_name: "Tester",
  address: "123 Pet Street",
  receive_marketing_message: false,
  role: "customer",
  is_email_verified: true,
  is_groomer: false,
};

describe("bookingStore loadUserInfo", () => {
  beforeEach(() => {
    useAuthStore.setState({
      user: null,
      userInfo: null,
    });

    useBookingStore.setState({
      currentStep: 1,
      address: "",
      serviceType: "mobile",
      city: "",
      province: "",
      postCode: "",
      selectedAddressId: null,
      selectedStoreId: null,
      addresses: [],
      isLoadingAddresses: false,
      stores: [],
      petName: "",
      selectedPetId: null,
      petType: "dog",
      breed: "",
      isMixedBreed: false,
      precisePetType: "",
      dateOfBirth: "",
      gender: "",
      weight: "",
      weightUnit: "lbs",
      coatCondition: "",
      approveShave: null,
      behavior: "",
      groomingFrequency: "",
      petPhoto: null,
      referenceStyles: [],
      photoIds: [],
      referencePhotoIds: [],
      photoUrls: [],
      referencePhotoUrls: [],
      specialNotes: "",
      servicePackage: "",
      serviceId: null,
      addOns: [],
      isLoginModalOpen: false,
      userInfo: null,
      isLoadingUserInfo: false,
      petBreeds: [],
      isLoadingBreeds: false,
      services: [],
      isLoadingServices: false,
      addOnsList: [],
      isLoadingAddOns: false,
      membershipPlans: [],
      isLoadingMembershipPlans: false,
      coupons: [],
      isLoadingCoupons: false,
      selectedCouponIds: [],
      useMembership: false,
      membershipPlanId: null,
      useMembershipDiscount: useBookingStore.getInitialState().useMembershipDiscount,
      useCashCoupon: useBookingStore.getInitialState().useCashCoupon,
      cashCouponCount: 0,
      couponType: null,
      selectedTimeSlots: [],
      notes: "",
      editingBookingId: null,
      editingOrderCode: null,
      editingOriginalPayload: null,
      editingHasExistingMembershipBenefit: false,
    });
  });

  it("copies the saved address without injecting hard-coded city or postal code", async () => {
    useAuthStore.getState().setUserInfo(mockUserInfo);

    await useBookingStore.getState().loadUserInfo();

    const state = useBookingStore.getState();
    expect(state.address).toBe("123 Pet Street");
    expect(state.city).toBe("");
    expect(state.postCode).toBe("");
    expect(state.userInfo).toEqual(mockUserInfo);
    expect(state.hasUnsavedChanges()).toBe(false);
  });
});

describe("bookingStore weight units", () => {
  it("sends lbs consistently when loading services and building a booking", async () => {
    const getServices = vi.spyOn(api, "getServices").mockResolvedValue([]);
    try {
      useBookingStore.getState().reset();
      useBookingStore.setState({ weight: "12", weightUnit: "lbs", serviceId: 5 });

      await useBookingStore.getState().loadServices();

      expect(getServices).toHaveBeenCalledWith(expect.objectContaining({
        weight: "12",
        weight_unit: "lbs",
      }));
      expect(useBookingStore.getState().getPetPayload().weight_unit).toBe("lbs");
      expect(useBookingStore.getState().getBookingSubmitPayload().weight_unit).toBe("lbs");
    } finally {
      getServices.mockRestore();
    }
  });
});

describe("bookingStore loadBookingDetailForEdit", () => {
  beforeEach(() => {
    useBookingStore.getState().reset();
  });

  it("clears a saved cash coupon when its data arrives after the customer opts out", async () => {
    const cashCoupon = {
      id: 2, template_id: 1, type: "membership_gift", category: "gift",
      apply_scope: "any", status: "active", amount: 5, expires_at: "2099-01-01",
    } as const;
    const birthdayCoupon = { ...cashCoupon, id: 3, type: "birthday", category: "birthday" };
    const getMyCoupons = vi.spyOn(api, "getMyCoupons").mockImplementation(async ({ category } = {}) => ({
      items: [category === "cash" ? cashCoupon : birthdayCoupon],
      total: 1,
      page: 1,
      page_size: 50,
    }));
    const previousUser = useAuthStore.getState().userInfo;
    try {
      useAuthStore.setState({ userInfo: mockUserInfo });
      useBookingStore.setState({ editingBookingId: 123, selectedCouponIds: [cashCoupon.id, birthdayCoupon.id] });

      const loading = useBookingStore.getState().loadCoupons();
      useBookingStore.getState().setUseCashCoupon(false);
      await loading;

      expect(useBookingStore.getState().selectedCouponIds).toEqual([birthdayCoupon.id]);
    } finally {
      getMyCoupons.mockRestore();
      useAuthStore.setState({ userInfo: previousUser });
    }
  });

  it("hydrates an unpaid in-store booking for editing without dropping the store id", () => {
    const detail: BookingDetailOut = {
      id: 123,
      order_code: "ORDER-123",
      status: "awaiting_payment",
      scheduled_time: null,
      preferred_time_slots: [{ date: "2026-05-12", slot: "am" }],
      address_snapshot: {
        address: "1 Store Street",
        city: "Vancouver",
        province: "BC",
        postal_code: "V6B 1A1",
        service_type: "in_store",
        store: { id: 7, name: "Downtown Store" },
      },
      pet_snapshot: {
        id: 9,
        name: "Momo",
        pet_type: "dog",
        breed: "Poodle",
        birthday: "2024-01",
        weight_value: "12",
        weight_unit: "lbs",
      },
      package_snapshot: {
        service_id: 5,
        name: "Full grooming",
      },
      addons_snapshot: [{ id: 11, name: "Nail trim" }],
      membership_snapshot: {
        plan_id: 1,
        plan_name: "Premium Plus",
        is_new: false,
        discount_rate: "0.90",
        membership_fee: "0",
      },
      coupon_snapshot: {},
      package_amount: "80.00",
      addons_amount: "12.00",
      membership_fee: "0.00",
      discount_rate: "0",
      discount_amount: "0.00",
      coupon_amount: "0.00",
      payable_amount: "92.00",
      deposit_amount: "20.00",
      final_amount: "92.00",
    };

    useBookingStore.getState().loadBookingDetailForEdit(detail);

    const state = useBookingStore.getState();
    const submitPayload = state.getBookingSubmitPayload();

    expect(state.currentStep).toBe(6);
    expect(state.editingBookingId).toBe(123);
    expect(state.editingOrderCode).toBe("ORDER-123");
    expect(state.useMembership).toBe(false);
    expect(state.useMembershipDiscount).toBe(true);
    expect(state.membershipPlanId).toBe(1);
    expect(state.editingHasExistingMembershipBenefit).toBe(true);
    expect(state.selectedStoreId).toBe(7);
    expect(submitPayload.store_id).toBe(7);
    expect(submitPayload.open_membership).toBe(false);
    expect(submitPayload.membership_plan_id).toBe(1);
    expect(submitPayload.preferred_time_slots).toEqual([{ date: "2026-05-12", slot: "am" }]);
    expect(state.editingOriginalPayload).toBe(JSON.stringify(submitPayload));
    expect(state.hasUnsavedChanges()).toBe(false);
    state.setNotes("Changed note");
    expect(state.hasUnsavedChanges()).toBe(true);
    state.setNotes("");
    expect(state.hasUnsavedChanges()).toBe(false);

    useBookingStore.getState().loadBookingDetailForEdit({
      ...detail,
      membership_snapshot: {
        ...detail.membership_snapshot,
        is_new: true,
        virtual_membership_coupon_used: true,
      },
    });
    const editedPurchase = useBookingStore.getState().getBookingSubmitPayload();
    expect(editedPurchase.open_membership).toBe(true);
    expect(editedPurchase.use_gift_coupon).toBe(true);
    expect(editedPurchase.selected_coupon_ids).toEqual([-1]);
  });

  it("treats legacy membership snapshots as an existing membership benefit", () => {
    const detail: BookingDetailOut = {
      id: 124,
      order_code: "ORDER-124",
      status: "awaiting_payment",
      scheduled_time: null,
      preferred_time_slots: [{ date: "2026-05-13", slot: "pm" }],
      address_snapshot: {
        address: "2 Home Street",
        city: "Vancouver",
        province: "BC",
        postal_code: "V6B 1A2",
        service_type: "mobile",
      },
      pet_snapshot: {
        id: 10,
        name: "Lulu",
        pet_type: "dog",
        breed: "Poodle",
        birthday: "2024-01",
        weight_value: "12",
        weight_unit: "lbs",
      },
      package_snapshot: {
        service_id: 5,
        name: "Full grooming",
      },
      addons_snapshot: [],
      membership_snapshot: {
        membership_id: 8,
        coupon_ids: [21],
      },
      coupon_snapshot: { used_coupon_ids: [21] },
      package_amount: "80.00",
      addons_amount: "0.00",
      membership_fee: "0.00",
      discount_rate: "0",
      discount_amount: "0.00",
      coupon_amount: "0.00",
      payable_amount: "80.00",
      deposit_amount: "20.00",
      final_amount: "80.00",
    };

    useBookingStore.getState().loadBookingDetailForEdit(detail);

    const state = useBookingStore.getState();

    expect(state.useMembership).toBe(false);
    expect(state.membershipPlanId).toBe(null);
    expect(state.editingHasExistingMembershipBenefit).toBe(true);
    expect(state.hasUnsavedChanges()).toBe(false);
    useBookingStore.setState({
      coupons: [{ id: 21, template_id: 1, type: "gift", category: "gift", apply_scope: "all", amount: "10.00", status: "active" }],
    });
    expect(state.hasUnsavedChanges()).toBe(false);
  });
});

describe("bookingStore checkout payload", () => {
  it("submits the selected virtual gift even when another real gift is available", () => {
    useBookingStore.getState().reset();
    useBookingStore.setState({
      userInfo: mockUserInfo,
      useMembership: true,
      useMembershipDiscount: false,
      coupons: [{ id: 93, template_id: 1, type: "register_gift", category: "gift", apply_scope: "all", amount: "10.00", status: "active" }],
      selectedCouponIds: [-1],
    });

    const payload = useBookingStore.getState().getBookingSubmitPayload();
    expect(payload.use_gift_coupon).toBe(true);
    expect(payload.use_membership_discount).toBe(false);
    expect(payload.selected_coupon_ids).toEqual([-1]);
  });
});

describe("bookingStore leave warning", () => {
  beforeEach(() => useBookingStore.getState().reset());

  it("ignores automatic defaults and progress, but detects an unreverted edit", () => {
    const store = useBookingStore.getState();
    expect(store.hasUnsavedChanges()).toBe(false);
    useBookingStore.setState({ province: "BC", currentStep: 2 });
    expect(store.hasUnsavedChanges()).toBe(false);

    useBookingStore.setState({
      addresses: [{ id: 7, address: "123 Pet Street", city: "Vancouver", province: "BC", postal_code: "V1V 1V1", service_type: "mobile", is_default: true }],
      selectedAddressId: 7,
      address: "123 Pet Street",
      city: "Vancouver",
      postCode: "V1V 1V1",
    });
    expect(store.hasUnsavedChanges()).toBe(false);

    store.setPetName("Buddy");
    expect(store.hasUnsavedChanges()).toBe(true);
    store.setPetName("");
    expect(store.hasUnsavedChanges()).toBe(false);

    store.setServiceType("in_home");
    expect(store.hasUnsavedChanges()).toBe(true);
    store.setServiceType("mobile");
    expect(store.hasUnsavedChanges()).toBe(false);
  });
});

describe("bookingStore loadAddresses", () => {
  it("selects the default initially but preserves an edited address when step 1 reloads", async () => {
    const getAddresses = vi.spyOn(api, "getAddresses").mockResolvedValue({
      items: [
        { id: 7, address: "Default Street", city: "Vancouver", province: "BC", postal_code: "V1V 1V1", service_type: "mobile", is_default: true },
        { id: 8, address: "Other Street", city: "Burnaby", province: "BC", postal_code: "V2V 2V2", service_type: "mobile", is_default: false },
      ],
      total: 2, page: 1, page_size: 10,
    });
    try {
      useBookingStore.getState().reset();
      await useBookingStore.getState().loadAddresses();
      expect(useBookingStore.getState().selectedAddressId).toBe(7);

      useBookingStore.getState().setSelectedAddressId(8);
      await useBookingStore.getState().loadAddresses();
      expect(useBookingStore.getState().selectedAddressId).toBe(8);
      expect(useBookingStore.getState().address).toBe("Other Street");

      useBookingStore.getState().setAddress("Edited Street");
      useBookingStore.getState().setSelectedAddressId(null);
      await useBookingStore.getState().loadAddresses();
      expect(useBookingStore.getState().selectedAddressId).toBeNull();
      expect(useBookingStore.getState().address).toBe("Edited Street");
    } finally {
      getAddresses.mockRestore();
    }
  });
});
