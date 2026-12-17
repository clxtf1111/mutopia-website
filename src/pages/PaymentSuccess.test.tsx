import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import { getBookingDetail, getMembershipInfo, type BookingDetailOut } from "@/lib/api";
import PaymentSuccess from "./PaymentSuccess";

vi.mock("@/lib/api", () => ({ getBookingDetail: vi.fn(), getMembershipInfo: vi.fn().mockResolvedValue({ is_member: false }) }));

const booking = {
  id: 42,
  status: "pending",
  package_snapshot: { name: "Bath" },
  addons_snapshot: [{ name: "Teeth brushing" }],
  address_snapshot: { address: "123 Main Street", city: "Vancouver", province: "BC" },
  preferred_time_slots: [{ date: "2026-12-04", slot: "morning" }],
  package_amount: "80",
  addons_amount: "10",
  membership_fee: "0",
  discount_rate: "0",
  discount_amount: "7.25",
  coupon_amount: "5",
  payable_amount: "77.75",
  deposit_amount: "77.75",
  final_amount: "0",
} satisfies BookingDetailOut;

it("restores order details from the checkout return URL", async () => {
  vi.mocked(getBookingDetail).mockResolvedValueOnce(booking);

  render(
    <MemoryRouter initialEntries={["/success?session_id=checkout&booking_id=42"]}>
      <PaymentSuccess />
    </MemoryRouter>,
  );

  expect(await screen.findByText("Bath + Teeth brushing")).toBeInTheDocument();
  expect(getBookingDetail).toHaveBeenCalledWith(42, "checkout");
  expect(screen.getByText("123 Main Street")).toBeInTheDocument();
  expect(screen.getByText(/2026\.12\.04/)).toBeInTheDocument();
  expect(screen.getByText("You saved $12.25")).toBeInTheDocument();
  expect(await screen.findByRole("button", { name: "Add membership" })).toBeInTheDocument();
});

it("shows only the matching check-in adjustment and its savings", async () => {
  vi.mocked(getBookingDetail).mockResolvedValueOnce({
    ...booking,
    checkout_adjustment: {
      display_items: [{ label: "Paw Treatment", amount: "3.00" }],
      savings: "0.30",
    },
  });

  render(
    <MemoryRouter initialEntries={["/success?session_id=cs_adjustment&booking_id=42"]}>
      <PaymentSuccess />
    </MemoryRouter>,
  );

  expect(await screen.findByText("Check-in adjustment")).toBeInTheDocument();
  expect(getBookingDetail).toHaveBeenCalledWith(42, "cs_adjustment");
  expect(screen.getByText("Paw Treatment")).toBeInTheDocument();
  expect(screen.getByText("$3.00")).toBeInTheDocument();
  expect(screen.getByText("You saved $0.30")).toBeInTheDocument();
  expect(screen.queryByText(/Teeth brushing|123 Main Street|Next step|You saved \$12.25/)).not.toBeInTheDocument();
});

it.each([
  { daysLeft: 30, visible: true },
  { daysLeft: 31, visible: false },
])("sets membership visibility for $daysLeft days remaining", async ({ daysLeft, visible }) => {
  const now = Date.parse("2026-12-06T00:00:00Z");
  const clock = vi.spyOn(Date, "now").mockReturnValue(now);
  try {
    vi.mocked(getBookingDetail).mockResolvedValueOnce(booking);
    vi.mocked(getMembershipInfo).mockResolvedValueOnce({
      is_member: true,
      end_at: new Date(now + daysLeft * 86_400_000).toISOString(),
    });

    render(
      <MemoryRouter initialEntries={["/success?session_id=checkout&booking_id=42"]}>
        <PaymentSuccess />
      </MemoryRouter>,
    );

    await screen.findByText("Bath + Teeth brushing");
    if (visible) {
      expect(await screen.findByRole("button", { name: "Add membership" })).toBeInTheDocument();
    } else {
      expect(screen.queryByRole("button", { name: "Add membership" })).not.toBeInTheDocument();
    }
  } finally {
    clock.mockRestore();
  }
});
