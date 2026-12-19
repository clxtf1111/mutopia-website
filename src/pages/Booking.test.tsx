import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Booking from "./Booking";
import { useAuthStore } from "@/components/auth/authStore";
import { useAccountStore } from "@/components/account/accountStore";
import { useBookingStore } from "@/components/booking/bookingStore";

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...actual,
    getServiceAreaProvinces: vi.fn().mockResolvedValue([]),
    getServiceAreas: vi.fn().mockResolvedValue([]),
    getPetBreeds: vi.fn().mockResolvedValue([]),
  };
});

describe("Booking step 1 validation", () => {
  beforeEach(() => {
    useBookingStore.getState().reset();
    useBookingStore.setState({ currentStep: 1, province: "BC" });
    useAuthStore.setState({ user: null, userInfo: null });
  });

  it("keeps Continue clickable and displays all required errors without advancing", () => {
    render(<MemoryRouter><Booking /></MemoryRouter>);

    const continueButton = screen.getByRole("button", { name: "Continue" });
    expect(continueButton).not.toBeDisabled();
    fireEvent.click(continueButton);

    expect(screen.getByText("Address is required")).toBeInTheDocument();
    expect(screen.getByText("Select a city")).toBeInTheDocument();
    expect(screen.getByText("Postal code is required")).toBeInTheDocument();
    expect(useBookingStore.getState().currentStep).toBe(1);
  });

  it("shows every required pet-field error and remains on step 2", () => {
    useBookingStore.setState({ currentStep: 2 });
    render(<MemoryRouter><Booking /></MemoryRouter>);

    fireEvent.click(screen.getAllByRole("button", { name: /^Continue/ })[0]);

    expect(screen.getByText("Pet name is required")).toBeInTheDocument();
    expect(screen.getByText("Breed is required")).toBeInTheDocument();
    expect(screen.getByText("Date of birth is required")).toBeInTheDocument();
    expect(screen.getByText("Gender is required")).toBeInTheDocument();
    expect(screen.getByText("Weight is required")).toBeInTheDocument();
    expect(screen.getByText("Coat condition is required")).toBeInTheDocument();
    expect(screen.getByText("Behavior is required")).toBeInTheDocument();
    expect(screen.getByText("Grooming frequency is required")).toBeInTheDocument();
    expect(useBookingStore.getState().currentStep).toBe(2);
  });

  it("requires a preferred time slot before leaving step 5", () => {
    useBookingStore.setState({ currentStep: 5, selectedTimeSlots: [] });
    render(<MemoryRouter><Booking /></MemoryRouter>);

    fireEvent.click(screen.getAllByRole("button", { name: /^Continue/ })[0]);

    expect(screen.getAllByText("Select at least one date and time period")[0]).toBeInTheDocument();
    expect(useBookingStore.getState().currentStep).toBe(5);
  });

  it("toggles step 5 time slots once when clicking either layout's checkbox", () => {
    const date = "2026-11-15";
    useBookingStore.setState({ currentStep: 5, selectedTimeSlots: [{ date, slot: "afternoon" }] });
    render(<MemoryRouter><Booking /></MemoryRouter>);

    const checkboxes = screen.getAllByRole("checkbox");
    expect(checkboxes).toHaveLength(4);
    fireEvent.click(checkboxes[0]); // Mobile morning
    expect(useBookingStore.getState().selectedTimeSlots).toEqual([
      { date, slot: "afternoon" },
      { date, slot: "morning" },
    ]);
    fireEvent.click(checkboxes[3]); // Desktop afternoon
    expect(useBookingStore.getState().selectedTimeSlots).toEqual([{ date, slot: "morning" }]);
  });

  it("requires agreement before proceeding from step 6", () => {
    useBookingStore.setState({ currentStep: 6 });
    render(<MemoryRouter><Booking /></MemoryRouter>);

    const proceedButton = screen.getByRole("button", { name: /Proceed to payment/i });
    const agreement = screen.getByRole("checkbox", { name: /I understand and agree/i });
    expect(proceedButton).toBeDisabled();
    expect(screen.getByRole("link", { name: "Cancellation Policy" })).toHaveAttribute("href", "#");
    expect(screen.getByRole("link", { name: "Terms of Service" })).toHaveAttribute("href", "#");

    fireEvent.click(agreement);
    expect(proceedButton).toBeEnabled();
    fireEvent.click(agreement);
    expect(proceedButton).toBeDisabled();
  });
});

describe("Booking checkout coupon selection", () => {
  afterEach(() => {
    useBookingStore.setState(useBookingStore.getInitialState());
    useAccountStore.setState(useAccountStore.getInitialState());
  });

  it.each([
    { isMember: true, firstVisit: true },
    { isMember: true, firstVisit: false },
    { isMember: false, firstVisit: true },
    { isMember: false, firstVisit: false },
  ])("preserves coupon opt-outs (existing member: $isMember, first checkout visit: $firstVisit)", ({ isMember, firstVisit }) => {
    const plan = {
      id: 1, name: "Premium Plus", description: "", benefits: [], fee: 99,
      discount_rate: "0.90", coupon_count: 6, coupon_amount: 5,
      duration_days: 365, coupon_valid_days: 365,
    };
    const cashCoupon = {
      id: 2, template_id: 1, type: "membership_gift", category: "gift",
      apply_scope: "any", status: "active", amount: 5, expires_at: "2099-01-01",
    } as const;
    const specialCoupon = { ...cashCoupon, id: 3, type: "birthday", category: "birthday" };
    const hasRealCashCoupon = isMember || firstVisit;
    const earlierCashCredit = { ...cashCoupon, id: 4, type: "invitee_gift", amount: 10, expires_at: "2098-01-01" };
    const noRequest = vi.fn().mockResolvedValue(undefined);
    useAccountStore.setState({
      membershipInfo: isMember ? { is_member: true, discount_rate: "0.90", gift_coupons_remaining: 1 } : null,
    });
    useBookingStore.setState({
      ...useBookingStore.getInitialState(),
      currentStep: 4,
      membershipPlans: [plan],
      coupons: [
        specialCoupon,
        ...(hasRealCashCoupon ? [cashCoupon] : []),
        ...(isMember ? [earlierCashCredit] : []),
      ],
      selectedTimeSlots: [{ date: "2027-01-15", slot: "afternoon" }],
      loadServices: noRequest,
      loadMembershipPlans: noRequest,
      loadAddOns: noRequest,
      loadCoupons: noRequest,
    });

    render(<MemoryRouter><Booking /></MemoryRouter>);
    const clickButton = (name: RegExp) => fireEvent.click(screen.getAllByRole("button", { name })[0]);
    const cashCheckbox = () => screen.getByRole("checkbox", { name: /Cash credit/i });
    const specialCheckbox = () => screen.getByRole("checkbox", { name: /Special gift/i });
    const discountCheckbox = () => screen.getAllByRole("checkbox", { name: /membership 10% off/i })[0];

    if (!firstVisit) {
      clickButton(/^Continue/);
      clickButton(/^Continue/);
      expect(cashCheckbox()).toBeChecked();
      expect(specialCheckbox()).toBeChecked();

      fireEvent.click(cashCheckbox());
      fireEvent.click(specialCheckbox());
      clickButton(/^Back$/);
      clickButton(/^Continue/);
      expect(cashCheckbox()).not.toBeChecked();
      expect(specialCheckbox()).not.toBeChecked();

      fireEvent.click(cashCheckbox());
      if (isMember) expect(useBookingStore.getState().selectedCouponIds).toEqual([cashCoupon.id]);
      fireEvent.click(specialCheckbox());
      clickButton(/^Back$/);
      clickButton(/^Back$/);
    }
    fireEvent.click(discountCheckbox());
    expect(screen.getAllByRole("checkbox", { name: /Cash coupon/i })[0]).not.toBeChecked();

    clickButton(/^Continue/);
    clickButton(/^Continue/);
    if (hasRealCashCoupon) expect(cashCheckbox()).not.toBeChecked();
    else expect(screen.queryByRole("checkbox", { name: /Cash credit/i })).not.toBeInTheDocument();
    expect(specialCheckbox()).not.toBeChecked();
    expect(useBookingStore.getState().getBookingSubmitPayload()).toMatchObject({
      use_membership_discount: false,
      use_gift_coupon: false,
      use_birthday_coupon: false,
      selected_coupon_ids: [],
      open_membership: false,
      membership_plan_id: null,
    });

    if (!isMember && hasRealCashCoupon) {
      fireEvent.click(cashCheckbox());
      clickButton(/^Back$/);
      clickButton(/^Back$/);
      clickButton(/^Continue without membership$/);
      clickButton(/^Continue/);
      expect(cashCheckbox()).toBeChecked();
      expect(useBookingStore.getState().getBookingSubmitPayload()).toMatchObject({
        open_membership: false,
        selected_coupon_ids: [cashCoupon.id],
      });

      fireEvent.click(cashCheckbox());
      clickButton(/^Add membership$/i);
      clickButton(/^Back$/);
      clickButton(/^Back$/);
      clickButton(/^Continue with membership$/);
      clickButton(/^Continue/);
      expect(useBookingStore.getState().getBookingSubmitPayload()).toMatchObject({
        open_membership: true,
        use_membership_discount: false,
        selected_coupon_ids: [],
      });
    }
  });
});
