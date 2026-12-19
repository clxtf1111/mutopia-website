import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useAccountStore } from "@/components/account/accountStore";
import { useAuthStore } from "@/components/auth/authStore";
import { useBookingStore } from "./bookingStore";
import { Step4 } from "./Step4";

afterEach(() => {
  cleanup();
  useAccountStore.setState(useAccountStore.getInitialState());
  useAuthStore.setState(useAuthStore.getInitialState());
  useBookingStore.setState(useBookingStore.getInitialState());
});

it.each([true, false])("shows the Step 4 discount when existing membership is %s", (isMember) => {
  const plan = {
    id: 1, name: "Premium Plus", description: "", benefits: [], fee: 99,
    discount_rate: "0.90", coupon_count: 6, coupon_amount: 5,
    duration_days: 365, coupon_valid_days: 365,
  };
  useAuthStore.setState({
    userInfo: {
      id: "owner", email: "owner@example.test", is_member: isMember, role: "client",
      receive_marketing_message: false, is_email_verified: true, is_groomer: false,
    },
  });
  useAccountStore.setState({
    membershipInfo: isMember
      ? { is_member: true, discount_rate: "0.90", gift_coupons_remaining: 1 }
      : null,
  });
  useBookingStore.setState({
    membershipPlans: [plan],
    coupons: [{
      id: 2, template_id: 1, type: "membership_gift", category: "gift",
      apply_scope: "any", status: "active", amount: 5, expires_at: "2099-01-01",
    }],
    loadServices: vi.fn().mockResolvedValue(undefined),
    loadMembershipPlans: vi.fn().mockResolvedValue(undefined),
    loadCoupons: vi.fn().mockResolvedValue(undefined),
  });
  const { unmount } = render(<Step4 />);

  expect(screen.getAllByText("Membership discount")).toHaveLength(2);
  expect(screen.getAllByRole("checkbox", { name: /membership 10% off/i })).toHaveLength(2);
  expect(screen.getAllByRole("checkbox", { name: isMember ? "Cash coupon (1 left)" : "Cash coupon (6 left)" })).toHaveLength(2);
  expect(screen.queryAllByText(/membership fee will be added later/i)).toHaveLength(isMember ? 0 : 2);

  const couponLabel = isMember ? "Cash coupon (1 left)" : "Cash coupon (6 left)";
  fireEvent.click(screen.getAllByRole("checkbox", { name: couponLabel })[0]);
  unmount();
  render(<Step4 />);
  expect(screen.getAllByRole("checkbox", { name: couponLabel })[0]).not.toBeChecked();
});
