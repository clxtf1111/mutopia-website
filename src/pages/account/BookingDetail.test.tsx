import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, MemoryRouter, Route, RouterProvider, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import BookingDetail from "./BookingDetail";
import { clientConfirmBookingTime, clientDecideAddOn, createDepositSession, createReview, createTipSession, getBookingDetail, getPetHealthReportPdf, getTipPaymentStatus, getCancelQuote, updateReview, type BookingDetailOut } from "@/lib/api";
import { HttpError } from "@/lib/http";
import { toast } from "sonner";
import { useBookingStore } from "@/components/booking/bookingStore";

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();

  return {
    ...actual,
    clientConfirmBookingTime: vi.fn(),
    clientDecideAddOn: vi.fn(),
    createDepositSession: vi.fn(),
    createReview: vi.fn(),
    createTipSession: vi.fn(),
    getCancelQuote: vi.fn(),
    getBookingDetail: vi.fn(),
    getPetHealthReportPdf: vi.fn(),
    getTipPaymentStatus: vi.fn(),
    updateReview: vi.fn(),
  };
});

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), {
    error: vi.fn(),
    success: vi.fn(),
    info: vi.fn(),
  }),
}));

function expectedLocalLabel(value: string) {
  const parsed = new Date(value);
  const pad2 = (part: number) => String(part).padStart(2, "0");

  return `${parsed.getFullYear()}-${pad2(parsed.getMonth() + 1)}-${pad2(parsed.getDate())} at ${pad2(parsed.getHours())}:${pad2(parsed.getMinutes())}`;
}

function apiLocalDateTime(value: Date) {
  const pad2 = (part: number) => String(part).padStart(2, "0");

  return `${value.getFullYear()}-${pad2(value.getMonth() + 1)}-${pad2(value.getDate())} ${pad2(value.getHours())}:${pad2(value.getMinutes())}`;
}

function renderBookingDetail(booking: BookingDetailOut) {
  vi.mocked(getBookingDetail).mockResolvedValue(booking);

  render(
    <MemoryRouter initialEntries={[`/account/bookings/${booking.id}`]}>
      <Routes>
        <Route path="/account/bookings/:bookingId" element={<BookingDetail />} />
        <Route path="/booking" element={<div>Booking flow</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

function makeCompletedBooking(overrides: Partial<BookingDetailOut> = {}): BookingDetailOut {
  return {
    id: 127,
    pet_id: 7,
    order_code: "BT260523PJQ",
    status: "completed",
    scheduled_time: "2026-05-24T08:00:00Z",
    pet_snapshot: { name: "Hugui" },
    package_snapshot: {
      name: "Full grooming",
      service_type: "Mobile",
      price: "95.00",
    },
    address_snapshot: {
      address: "100 Vancouver Cres",
      city: "Miramichi",
      province: "NB",
      postal_code: "E1N 2E5",
    },
    addons_snapshot: [{ name: "Teeth brushing", price: "10.00" }],
    membership_snapshot: {},
    coupon_snapshot: {},
    package_amount: "95.00",
    addons_amount: "10.00",
    membership_fee: "0.00",
    discount_rate: "0",
    discount_amount: "0.00",
    coupon_amount: "0.00",
    payable_amount: "105.00",
    deposit_amount: "20.00",
    final_amount: "105.00",
    payments: [
      { id: 1, kind: "deposit", amount: "20.00", currency: "usd", status: "paid" },
      { id: 2, kind: "final", amount: "85.00", currency: "usd", status: "succeeded" },
    ],
    ...overrides,
  };
}

describe("BookingDetail", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    vi.mocked(getTipPaymentStatus).mockResolvedValue({ status: "open" });
    useBookingStore.getState().reset();
  });

  it("shows confirmed booking status without the pet passport card", async () => {
    renderBookingDetail(makeCompletedBooking({ status: "confirmed" }));

    expect(await screen.findByText("Ready for service")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /care passport/i })).not.toBeInTheDocument();
  });

  it("shows the sum of package and add-ons before discounts in the package card", async () => {
    renderBookingDetail(makeCompletedBooking({
      discount_rate: "0.90",
      discount_amount: "10.00",
      final_amount: "95.00",
      payable_amount: "95.00",
    }));

    expect(await screen.findByText("Package and add-on")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Toggle package and add-on details" }).parentElement)
      .toHaveTextContent("$105.00");
  });

  it("shows persisted service discounts and the tax-inclusive payable amount", async () => {
    renderBookingDetail(makeCompletedBooking({
      id: 99,
      status: "checked_in",
      package_amount: "124.53",
      addons_amount: "36.00",
      mobile_van_service_amount: "25.00",
      safety_insurance_amount: "10.00",
      discount_rate: "0.90",
      discount_amount: "19.55",
      coupon_amount: "5.00",
      pre_gst_total: "170.98",
      gst_amount: "8.55",
      final_amount: "179.53",
      used_coupons: [{ id: 93, template_name: "Cash credit", category: "cash", type: "cash", amount: "5.00" }],
    }));

    const priceRow = (await screen.findByRole("button", { name: "Toggle total estimation details" })).parentElement;
    expect(priceRow).toHaveTextContent("was $195.53");
    expect(priceRow).toHaveTextContent("$170.98");
    expect(priceRow).not.toHaveTextContent("$179.53");
    expect(screen.getByLabelText("Applied offers")).toHaveTextContent("10% OFF");
    expect(screen.getByLabelText("Applied offers")).toHaveTextContent("-$5.00 Cash credit");
    expect(screen.getByText("Total payable: $170.98 plus tax = $179.53")).toBeInTheDocument();
    expect(screen.queryByText(/Membership fee was added/)).not.toBeInTheDocument();
  });

  it("omits absent offer rows and includes a purchased membership in the payable formula", async () => {
    renderBookingDetail(makeCompletedBooking({
      membership_fee: "99.00",
      pre_gst_total: "105.00",
      gst_amount: "10.20",
      final_amount: "214.20",
    }));

    expect(await screen.findByText("* $99.00 Membership fee was added.")).toBeInTheDocument();
    expect(screen.queryByLabelText("Applied offers")).not.toBeInTheDocument();
    expect(screen.getByText("Total payable: $105.00 + $99.00 plus tax = $214.20")).toBeInTheDocument();
  });

  it("includes a settled personalization charge before a second check-in adjustment", async () => {
    renderBookingDetail(makeCompletedBooking({
      status: "checkup_adjustment_pending",
      package_snapshot: { name: "Full grooming", manual_amount: "10.00", manual_items: [{ label: "Matted coat", amount: "10.00" }] },
      adjustments: [
        { id: 6, kind: "check_up", status: "paid", amount: "10.00", created_at: "2026-05-24T07:00:00Z" },
        { id: 7, kind: "check_up", status: "pending", amount: "5.00", created_at: "2026-05-24T08:30:00Z", display_items: [{ label: "Extra brushing", amount: "5.00" }] },
      ],
    }));

    expect(await screen.findByText("Package and add-on")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Toggle package and add-on details" }).parentElement)
      .toHaveTextContent("$120.00");
  });

  it("keeps the original order and check-in adjustment separate after payment", async () => {
    renderBookingDetail(makeCompletedBooking({
      package_amount: "105.00",
      addons_amount: "15.00",
      addons_snapshot: [{ name: "Teeth brushing", price: "15.00" }],
      adjustments: [{
        id: 7, kind: "check_up", status: "paid", amount: "25.00", created_at: "2026-05-24T08:30:00Z",
        display_items: [{ label: "Package adjustment", amount: "10.00" }, { label: "Teeth brushing", amount: "5.00" }, { label: "Matted coat", amount: "10.00" }],
        details: {
          original_package_snapshot: { name: "Full grooming", price: "95.00" },
          original_addons_snapshot: [{ id: 1, name: "Teeth brushing", price: "10.00" }],
        },
      }],
    }));

    expect(await screen.findByText("Package and add-on")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Toggle package and add-on details" }));
    expect(screen.getByText("Package adjustment")).toBeInTheDocument();
    expect(screen.getByText("Matted coat")).toBeInTheDocument();
    expect(screen.getAllByText("$95.00").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Toggle package and add-on details" }).parentElement)
      .toHaveTextContent("$130.00");
  });

  it("shows a pending check-in charge in the hero and adjusted prices", async () => {
    renderBookingDetail(makeCompletedBooking({
      status: "checkup_adjustment_pending",
      pre_gst_total: "100.00",
      discount_rate: "0.90",
      adjustments: [{
        id: 7,
        kind: "check_up",
        status: "pending",
        amount: "25.00",
        created_at: "2026-05-24T08:30:00Z",
        quoted_total_amount: "130.00",
        gst_amount: "6.19",
        display_items: [
          { label: "Package adjustment", amount: "10.00" },
          { label: "Teeth brushing", amount: "5.00" },
          { label: "Severely matted", amount: "10.00" },
        ],
        details: {
          package_price: "105.00",
          original_addons_snapshot: [{ id: 1, name: "Teeth brushing", price: "10.00" }],
          addons: [{ id: 1, name: "Teeth brushing", price: "15.00" }],
          manual_items: [{ label: "Severely matted", amount: "10.00" }],
          pre_gst_total: "123.81",
        },
      }],
    }));

    expect(await screen.findByText("Waiting for payment")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Go pay for adjustment" })).toBeInTheDocument();
    expect(screen.getByText("Severely matted $10.00")).toBeInTheDocument();
    expect(screen.getByText("Severely matted")).toBeInTheDocument();
    expect(screen.getAllByText("$130.00").length).toBeGreaterThan(0);
    expect(screen.getByText("Total payable: $123.81 plus tax = $130.00")).toBeInTheDocument();
    expect(screen.getByText("Final price includes check-in adjustment")).toBeInTheDocument();

    vi.mocked(clientDecideAddOn).mockResolvedValue({ ok: true, status: "paid" });
    vi.mocked(getBookingDetail).mockResolvedValueOnce(makeCompletedBooking({ status: "checked_in" }));
    fireEvent.click(screen.getByRole("button", { name: "Go pay for adjustment" }));
    await waitFor(() => expect(clientDecideAddOn).toHaveBeenCalledWith(127, 7, true));
  });

  it("keeps a confirmed refund visible while Stripe is still processing it", async () => {
    renderBookingDetail(makeCompletedBooking({
      status: "checkup_adjustment_pending",
      gst_amount: "5.00",
      adjustments: [{
        id: 8,
        kind: "check_up",
        status: "refund_pending",
        amount: "-5.00",
        gst_amount: "4.76",
        created_at: "2026-05-24T08:30:00Z",
        display_items: [{ label: "Removed add-on", amount: "-5.00" }],
      }],
    }));

    expect(await screen.findByText("Refund processing")).toBeInTheDocument();
    expect(screen.getByText("Refund is being processed")).toBeInTheDocument();
    expect(screen.getByText("Refund: $4.76 plus tax = $5.00")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirm refund" })).not.toBeInTheDocument();
  });

  it("fills the history hero progress for a canceled and refunded booking", async () => {
    renderBookingDetail(makeCompletedBooking({ status: "canceled_and_refunded" }));

    const badge = await screen.findByText("Service canceled and refunded");
    expect(badge.parentElement?.parentElement?.querySelector('[style*="width: 100%"]')).toBeInTheDocument();
  });

  it.each([
    ["canceled", "pending", "Service canceled · Refund processing"],
    ["refunded", "failed", "Service canceled · Refund failed"],
  ] as const)("shows %s with a %s cancellation refund", async (status, refundStatus, label) => {
    renderBookingDetail(makeCompletedBooking({ status, cancellation_refund_status: refundStatus }));

    expect(await screen.findByText(label)).toBeInTheDocument();
    expect(screen.queryByText("Service canceled and refunded")).not.toBeInTheDocument();
  });

  it("fills the history hero progress for a terminated and refunded booking", async () => {
    renderBookingDetail(makeCompletedBooking({ status: "terminated_and_refunded" }));

    const badge = await screen.findByText("Service terminated and refunded");
    expect(badge.parentElement?.parentElement?.querySelector('[style*="width: 100%"]')).toBeInTheDocument();
  });

  it("fills the history hero progress for a completed booking", async () => {
    renderBookingDetail(makeCompletedBooking({ status: "completed" }));

    const badge = await screen.findByText("Service completed!");
    expect(badge.parentElement?.parentElement?.querySelector('[style*="width: 100%"]')).toBeInTheDocument();
  });

  it("shows the refund before GST in the check-in hero", async () => {
    renderBookingDetail(makeCompletedBooking({
      status: "checkup_adjustment_pending",
      gst_amount: "8.55",
      adjustments: [{
        id: 11,
        kind: "check_up",
        status: "pending",
        amount: "-9.45",
        gst_amount: "8.10",
        created_at: "2026-10-24T08:30:00Z",
        display_items: [{ label: "Add-on adjustment", amount: "-10.00" }],
      }],
    }));

    expect(await screen.findByText("Refund: $9.00 plus tax = $9.45")).toBeInTheDocument();
    expect(screen.getByText("Waiting for payment")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Go pay for adjustment" })).toBeInTheDocument();
  });

  it("shows an additional charge before GST in the check-in hero", async () => {
    renderBookingDetail(makeCompletedBooking({
      status: "checkup_adjustment_pending",
      gst_amount: "5.00",
      adjustments: [{
        id: 12,
        kind: "check_up",
        status: "pending",
        amount: "10.50",
        gst_amount: "5.50",
        created_at: "2026-10-24T08:30:00Z",
        display_items: [{ label: "Add-on adjustment", amount: "10.00" }],
      }],
    }));

    expect(await screen.findByText("To pay: $10.00 plus tax = $10.50")).toBeInTheDocument();
  });

  it("shows the on-the-way status in the booking Hero", async () => {
    renderBookingDetail(makeCompletedBooking({ status: "traveling" }));

    const badgeLabel = await screen.findByText("Groomer is on the way");
    expect(badgeLabel.parentElement).toHaveClass("bg-[#E8FAE9]");
    expect(screen.queryByText("Traveling")).not.toBeInTheDocument();
  });

  it("shows the selected appointment time for an unpaid booking after the scheduled time has passed", async () => {
    renderBookingDetail({
      id: 123,
      order_code: "ORDER-123",
      status: "awaiting_payment",
      scheduled_time: null,
      payment_due_at: "2026-05-04T10:00:00Z",
      preferred_time_slots: [
        { date: "2026-05-02", slot: "morning" },
        { date: "2026-05-03", slot: "morning" },
        { date: "2026-05-04", slot: "afternoon" },
      ],
      pet_snapshot: { name: "Momo" },
      package_snapshot: {
        name: "Full grooming",
        service_type: "Mobile",
        price: "80.00",
      },
      address_snapshot: {
        address: "100 Vancouver Cres",
        city: "Miramichi",
        province: "NB",
        postal_code: "E1N 2E5",
      },
      addons_snapshot: [],
      membership_snapshot: {},
      coupon_snapshot: {},
      package_amount: "80.00",
      addons_amount: "0.00",
      membership_fee: "0.00",
      discount_rate: "0",
      discount_amount: "0.00",
      coupon_amount: "0.00",
      payable_amount: "80.00",
      deposit_amount: "20.00",
      final_amount: "80.00",
    });

    expect(await screen.findByText("Time selected")).toBeInTheDocument();
    expect(screen.getByText("2026-05-02 AM", { exact: false })).toBeInTheDocument();
    expect(screen.getByText("2026-05-03 AM", { exact: false })).toBeInTheDocument();
    expect(screen.getByText("2026-05-04 PM", { exact: false })).toBeInTheDocument();
    expect(screen.getByText("Waiting for payment")).toBeInTheDocument();
    expect(screen.getByText("Upcoming booking - Momo")).toBeInTheDocument();
    expect(screen.getByText(`Pay before ${expectedLocalLabel("2026-05-04T10:00:00Z")}`)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Go pay" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Edit booking" }));

    expect(screen.getByText("Booking flow")).toBeInTheDocument();
    expect(useBookingStore.getState().currentStep).toBe(6);
    expect(useBookingStore.getState().editingBookingId).toBe(123);
    expect(useBookingStore.getState().selectedTimeSlots).toEqual([
      { date: "2026-05-02", slot: "morning" },
      { date: "2026-05-03", slot: "morning" },
      { date: "2026-05-04", slot: "afternoon" },
    ]);
  });

  it("shows the scheduled service time in the summary when a booking has scheduled_time", async () => {
    const scheduledTime = "2026-01-01T10:00:00Z";

    renderBookingDetail({
      id: 124,
      order_code: "ORDER-124",
      status: "awaiting_payment",
      scheduled_time: scheduledTime,
      pet_snapshot: { name: "Momo" },
      package_snapshot: {
        name: "Full grooming",
        service_type: "Mobile",
        price: "80.00",
      },
      address_snapshot: {
        address: "100 Vancouver Cres",
        city: "Miramichi",
        province: "NB",
        postal_code: "E1N 2E5",
      },
      addons_snapshot: [],
      membership_snapshot: {},
      coupon_snapshot: {},
      package_amount: "80.00",
      addons_amount: "0.00",
      membership_fee: "0.00",
      discount_rate: "0",
      discount_amount: "0.00",
      coupon_amount: "0.00",
      payable_amount: "80.00",
      deposit_amount: "20.00",
      final_amount: "80.00",
    });

    expect(
      await screen.findByText(`Full grooming - Mobile ${expectedLocalLabel(scheduledTime)}`),
    ).toBeInTheDocument();
  });

  it("shows cancellation fee and groomer on the way status in the cancel dialog", async () => {
    const scheduledTime = apiLocalDateTime(new Date(Date.now() + 60 * 60 * 1000));
    vi.mocked(getCancelQuote).mockResolvedValueOnce({
      can_cancel: true,
      policy: "client_cancel_v5",
      blocked_reason: "",
      fee_rate: "0.40",
      refund_rate: "0.60",
      paid_total: "100.00",
      estimated_refund: "60.00",
      late_minutes: null,
      coupon_count: 0,
    });

    renderBookingDetail({
      id: 128,
      order_code: "ORDER-128",
      status: "confirmed",
      scheduled_time: scheduledTime,
      pet_snapshot: { name: "Momo" },
      package_snapshot: {
        name: "Full grooming",
        service_type: "Mobile",
        price: "80.00",
      },
      address_snapshot: {
        address: "100 Vancouver Cres",
        city: "Miramichi",
        province: "NB",
        postal_code: "E1N 2E5",
      },
      addons_snapshot: [],
      membership_snapshot: {},
      coupon_snapshot: {},
      package_amount: "80.00",
      addons_amount: "0.00",
      membership_fee: "0.00",
      discount_rate: "0",
      discount_amount: "0.00",
      coupon_amount: "0.00",
      payable_amount: "80.00",
      deposit_amount: "20.00",
      final_amount: "80.00",
    });

    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));

    expect(getCancelQuote).toHaveBeenCalledWith(128);
    expect(await screen.findByText("Groomer is on the way")).toBeInTheDocument();
    expect(screen.getByText("Rule for cancellation")).toBeInTheDocument();
    expect(screen.getByText("You will be charged 40% of the booking service total.")).toBeInTheDocument();
    expect(screen.getByText("Reason for cancellation")).toBeInTheDocument();
  });

  it("disables cancellation submit when the cancellation fee cannot be loaded", async () => {
    vi.mocked(getCancelQuote).mockRejectedValueOnce(new Error("Quote failed"));

    renderBookingDetail({
      id: 129,
      order_code: "ORDER-129",
      status: "confirmed",
      scheduled_time: "2026-05-31 17:00",
      pet_snapshot: { name: "Momo" },
      package_snapshot: {
        name: "Full grooming",
        service_type: "Mobile",
        price: "80.00",
      },
      address_snapshot: {
        address: "100 Vancouver Cres",
        city: "Miramichi",
        province: "NB",
        postal_code: "E1N 2E5",
      },
      addons_snapshot: [],
      membership_snapshot: {},
      coupon_snapshot: {},
      package_amount: "80.00",
      addons_amount: "0.00",
      membership_fee: "0.00",
      discount_rate: "0",
      discount_amount: "0.00",
      coupon_amount: "0.00",
      payable_amount: "80.00",
      deposit_amount: "20.00",
      final_amount: "80.00",
    });

    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    fireEvent.change(screen.getByPlaceholderText("Share your reason"), {
      target: { value: "Schedule changed" },
    });

    expect(await screen.findByText("Unable to load cancellation fee.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Yes, send request" })).toBeDisabled();
  });

  it("sends the proposed time with a local datetime string when confirming", async () => {
    const initialBooking: BookingDetailOut = {
      id: 126,
      order_code: "ORDER-126",
      status: "awaiting_client_confirmation",
      scheduled_time: null,
      time_options: [
        {
          date: "2026-05-17",
          slot: "am",
          time: "08:00",
          datetime_local: "2026-05-17 08:00",
        },
      ],
      pet_snapshot: { name: "Momo" },
      package_snapshot: {
        name: "Full grooming",
        service_type: "Mobile",
        price: "80.00",
      },
      address_snapshot: {
        address: "100 Vancouver Cres",
        city: "Miramichi",
        province: "NB",
        postal_code: "E1N 2E5",
      },
      addons_snapshot: [],
      membership_snapshot: {},
      coupon_snapshot: {},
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

    vi.mocked(getBookingDetail).mockResolvedValue(initialBooking);
    vi.mocked(clientConfirmBookingTime).mockResolvedValue({ ok: true });

    render(
      <MemoryRouter initialEntries={["/account/bookings/126"]}>
        <Routes>
          <Route path="/account/bookings/:bookingId" element={<BookingDetail />} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Confirm" }));

    await waitFor(() => {
      expect(clientConfirmBookingTime).toHaveBeenCalledWith(126, {
        accept: true,
        selected_time: {
          date: "2026-05-17",
          slot: "am",
          time: "08:00",
          datetime_local: "2026-05-17 08:00",
        },
      });
    });
  });

  it("refreshes the detail when starting payment fails because the booking expired", async () => {
    const initialBooking: BookingDetailOut = {
      id: 125,
      order_code: "ORDER-125",
      status: "awaiting_payment",
      scheduled_time: null,
      pet_snapshot: { name: "Momo" },
      package_snapshot: {
        name: "Full grooming",
        service_type: "Mobile",
        price: "80.00",
      },
      address_snapshot: {
        address: "100 Vancouver Cres",
        city: "Miramichi",
        province: "NB",
        postal_code: "E1N 2E5",
      },
      addons_snapshot: [],
      membership_snapshot: {},
      coupon_snapshot: {},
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
    vi.mocked(getBookingDetail)
      .mockResolvedValueOnce(initialBooking)
      .mockResolvedValueOnce({
        ...initialBooking,
        status: "booking_canceled",
        cancel_reason: "Payment expired after 3 days",
        canceled_by: "system",
      });
    vi.mocked(createDepositSession).mockRejectedValueOnce(
      new HttpError("Booking payment expired", 409, "Conflict"),
    );

    render(
      <MemoryRouter initialEntries={["/account/bookings/125"]}>
        <Routes>
          <Route path="/account/bookings/:bookingId" element={<BookingDetail />} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Go pay" }));

    await waitFor(() => {
      expect(screen.getByText("Service canceled")).toBeInTheDocument();
    });
    expect(screen.getByText("Payment expired after 3 days")).toBeInTheDocument();
    expect(toast.error).toHaveBeenCalledWith("This booking has expired and was canceled.");
  });

  it("shows the minimum deposit message when payment is rejected", async () => {
    const message = "The minimum deposit is CAD $0.50. Please contact support for help.";
    renderBookingDetail(makeCompletedBooking({
      status: "awaiting_payment",
      deposit_amount: "0.49",
    }));
    vi.mocked(createDepositSession).mockRejectedValueOnce(
      new HttpError(message, 422, "Unprocessable Entity", {
        code: "deposit_below_minimum",
        error: message,
      }),
    );

    fireEvent.click(await screen.findByRole("button", { name: "Go pay" }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(message));
    expect(getBookingDetail).toHaveBeenCalledTimes(1);
  });

  it("opens Checkout when the owner chooses a payment method", async () => {
    renderBookingDetail(makeCompletedBooking({ status: "awaiting_payment" }));
    vi.mocked(createDepositSession).mockReturnValue(new Promise(() => {}));

    fireEvent.click(await screen.findByRole("button", { name: "Choose payment method" }));

    expect(createDepositSession).toHaveBeenCalledWith(127, true);
  });

  it("starts tip payment from a completed booking", async () => {
    renderBookingDetail(makeCompletedBooking());
    vi.mocked(createTipSession).mockReturnValue(new Promise(() => {}));

    expect(await screen.findByText("Tip your groomer?")).toBeInTheDocument();
    expect(screen.getByText("History booking - Hugui")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Review" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Receipt" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "12% - 12.60$" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Confirm & release Groomer" }));

    await waitFor(() => {
      expect(createTipSession).toHaveBeenCalledWith(127, "12.60");
    });
  });

  it("waits for confirmation when a direct tip charge has an uncertain outcome", async () => {
    const booking = makeCompletedBooking();
    vi.mocked(getBookingDetail).mockResolvedValue(booking);
    vi.mocked(createTipSession).mockResolvedValue({ status: "verification_required", payment_id: 9, tip_decision: "" });
    renderBookingDetail(booking);

    fireEvent.click(await screen.findByRole("button", { name: "Confirm & release Groomer" }));

    await waitFor(() => {
      expect(toast.info).toHaveBeenCalledWith("Checking your tip payment. Please try again shortly.");
    });
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("shows Service completed while waiting for the health report", async () => {
    renderBookingDetail(makeCompletedBooking({ status: "pending_report" }));

    expect(await screen.findByText("Service completed")).toBeInTheDocument();
    expect(screen.getByText("Waiting for health report")).toBeInTheDocument();
  });

  it("shows Waiting for payment and the tip action while waiting for the owner tip", async () => {
    renderBookingDetail(makeCompletedBooking({ status: "waiting_tip", hero_stage: "handover_checkout" }));

    expect(await screen.findByText("Waiting for payment")).toBeInTheDocument();
    expect(screen.getByText("Review health report and tip your groomer")).toBeInTheDocument();
    expect(screen.getByText("Tip your groomer?")).toBeInTheDocument();
  });

  it("shows the completed status and Review action in history details", async () => {
    renderBookingDetail(makeCompletedBooking({ tip_decision: "system_closed", can_review: true }));

    expect(await screen.findByText("Service completed!")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Review" })).toBeInTheDocument();
  });

  it("opens the order's published health report before the owner tips or reviews", async () => {
    vi.mocked(getPetHealthReportPdf).mockResolvedValueOnce(new Blob(["%PDF-1.4"], { type: "application/pdf" }));
    const createObjectUrl = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:booking-health-report");

    try {
      renderBookingDetail(makeCompletedBooking({ has_health_report: true, health_report_id: 42 }));

      expect(await screen.findByText("Service completed")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Health report" }));
      expect(getPetHealthReportPdf).toHaveBeenCalledWith(7, 42, expect.any(AbortSignal));
      expect(await screen.findByTitle("PDF preview")).toHaveAttribute("src", "blob:booking-health-report");
      expect(screen.getByRole("link", { name: "Download" })).toHaveAttribute("download", "health-report-BT260523PJQ.pdf");
      fireEvent.click(screen.getByRole("button", { name: "Close PDF preview" }));
    } finally {
      createObjectUrl.mockRestore();
    }
  });

  it("cancels the previous report preview when switching orders", async () => {
    vi.mocked(getBookingDetail).mockImplementation(async (id) => makeCompletedBooking({
      id,
      has_health_report: id === 127,
      health_report_id: id === 127 ? 42 : null,
    }));
    vi.mocked(getPetHealthReportPdf).mockImplementationOnce((_petId, _reportId, signal) => (
      new Promise<Blob>((_resolve, reject) => {
        signal?.addEventListener("abort", () => reject(signal.reason), { once: true });
      })
    ));
    const router = createMemoryRouter(
      [{ path: "/account/bookings/:bookingId", element: <BookingDetail /> }],
      { initialEntries: ["/account/bookings/127"] },
    );
    render(<RouterProvider router={router} />);

    fireEvent.click(await screen.findByRole("button", { name: "Health report" }));
    expect(await screen.findByRole("dialog", { name: "PDF preview" })).toBeInTheDocument();
    const signal = vi.mocked(getPetHealthReportPdf).mock.calls[0][2];
    await act(() => router.navigate("/account/bookings/128"));

    expect(signal?.aborted).toBe(true);
    expect(screen.queryByRole("dialog", { name: "PDF preview" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Health report" })).not.toBeInTheDocument();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("keeps the current order report when the previous order loads late", async () => {
    let finishPreviousOrder!: (order: BookingDetailOut) => void;
    const previousOrder = new Promise<BookingDetailOut>((resolve) => { finishPreviousOrder = resolve; });
    const currentOrder = makeCompletedBooking({ id: 128, pet_id: 8, has_health_report: true, health_report_id: 43 });
    vi.mocked(getBookingDetail).mockImplementation((id) => id === 127 ? previousOrder : Promise.resolve(currentOrder));
    vi.mocked(getPetHealthReportPdf).mockRejectedValueOnce(new HttpError("Not found", 404, "Not Found"));
    const router = createMemoryRouter(
      [{ path: "/account/bookings/:bookingId", element: <BookingDetail /> }],
      { initialEntries: ["/account/bookings/127"] },
    );
    render(<RouterProvider router={router} />);
    await waitFor(() => expect(getBookingDetail).toHaveBeenCalledWith(127));
    await act(() => router.navigate("/account/bookings/128"));
    await act(async () => finishPreviousOrder(makeCompletedBooking({ has_health_report: true, health_report_id: 42 })));

    fireEvent.click(await screen.findByRole("button", { name: "Health report" }));
    expect(getPetHealthReportPdf).toHaveBeenCalledWith(8, 43, expect.any(AbortSignal));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Health report is no longer available"));
  });

  it("keeps the optional tip entry available when the owner enters zero", async () => {
    renderBookingDetail(makeCompletedBooking());

    expect(await screen.findByText("Tip your groomer?")).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText("Enter tip"), {
      target: { value: "0" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirm & release Groomer" }));

    expect(createTipSession).toHaveBeenCalledWith(127, "0.00");
  });

  it.each(["known", "pending"])("shows the refund receipt when GST is %s", async (gstStatus) => {
    const gstKnown = gstStatus === "known";
    renderBookingDetail(makeCompletedBooking({
      receipt: {
        number: "MUTOP-2026-0127", pet_name: "Hugui", groomer_name: "Laura", scheduled: "May 24, 2026",
        has_refund: true, refund_reason: "Canceled", gst_label: "GST (5%)", gst_number: "123", methods: [],
        groups: [{
          id: 1, kind: "deposit", created_at: "May 23, 2026", subtotal: "130.00", gst: "6.50", total: "136.50",
          items: [{ label: "Full grooming", amount: "100.00" }, { label: "Membership fee", amount: "30.00" }],
          refunds: [{
            id: 2, status: "paid", reason: "Canceled", created_at: "May 24, 2026",
            subtotal: gstKnown ? "100.00" : null, gst: gstKnown ? "5.00" : null, total: "105.00",
            items: gstKnown ? [{ label: "Service refund", amount: "70.00" }, { label: "Membership refund", amount: "30.00" }] : [],
          }],
        }],
      },
    }));

    fireEvent.click(await screen.findByRole("button", { name: "Receipt" }));

    const receipt = within(screen.getByRole("dialog"));
    if (gstKnown) {
      expect(receipt.getByText("Service refund").parentElement).toHaveTextContent("-$70.00");
      expect(receipt.getByText("Membership refund").parentElement).toHaveTextContent("-$30.00");
    } else {
      expect(receipt.getByText("Pending review").parentElement).toHaveTextContent("GST (5%)");
      expect(receipt.queryByText("Service refund")).not.toBeInTheDocument();
    }
    expect(receipt.getByText("Refund total").parentElement).toHaveTextContent("-$105.00");
  });

  it("shows a review card for a completed reviewed booking", async () => {
    renderBookingDetail(makeCompletedBooking({
      review: {
        id: 11,
        rating: 5,
        technical_rating: 5,
        attitude_rating: 5,
        environment_rating: 5,
        comment: "Laura is super professional and very detailed oriented groomer. Thanks Laura!",
        created_at: "2026-05-30T08:21:00Z",
      },
    }));

    expect(await screen.findByText("Service completed and reviewed")).toBeInTheDocument();
    expect(screen.getByText("Review")).toBeInTheDocument();
    expect(screen.getByText(expectedLocalLabel("2026-05-30T08:21:00Z"))).toBeInTheDocument();
    expect(screen.getByText("Laura is super professional and very detailed oriented groomer. Thanks Laura!")).toBeInTheDocument();
    expect(screen.queryByText("Groomer reply")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Modify" }));

    expect(screen.getByRole("heading", { name: "Rating and review" })).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Share more details")).toHaveValue(
      "Laura is super professional and very detailed oriented groomer. Thanks Laura!",
    );
  });

  it("shows the groomer's reply after the review editing window closes", async () => {
    renderBookingDetail(makeCompletedBooking({
      can_review: false,
      review: {
        id: 11,
        rating: 5,
        comment: "Thanks Laura!",
        groomer_reply: "It was lovely grooming Hugui!",
        created_at: "2026-05-30T08:21:00Z",
      },
    }));

    expect(await screen.findByText("Thanks Laura!")).toBeInTheDocument();
    expect(screen.getByText("Groomer reply")).toBeInTheDocument();
    expect(screen.getByText("It was lovely grooming Hugui!")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Modify" })).not.toBeInTheDocument();
  });

  it("updates an existing review from the modify dialog", async () => {
    const reviewedBooking = makeCompletedBooking({
      review: {
        id: 11,
        rating: 4,
        technical_rating: 4,
        attitude_rating: 5,
        environment_rating: 3,
        comment: "Original review",
        created_at: "2026-05-30T08:21:00Z",
      },
    });
    vi.mocked(getBookingDetail)
      .mockResolvedValueOnce(reviewedBooking)
      .mockResolvedValueOnce({
        ...reviewedBooking,
        review: {
          ...reviewedBooking.review!,
          rating: 5,
          technical_rating: 5,
          environment_rating: 5,
          comment: "Updated review",
        },
      });
    vi.mocked(updateReview).mockResolvedValueOnce({ ok: true, review_id: 11 });

    render(
      <MemoryRouter initialEntries={["/account/bookings/127"]}>
        <Routes>
          <Route path="/account/bookings/:bookingId" element={<BookingDetail />} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Modify" }));
    fireEvent.click(screen.getByRole("button", { name: "Overall rating 5 stars" }));
    fireEvent.click(screen.getByRole("button", { name: "Technical skill 5 stars" }));
    fireEvent.click(screen.getByRole("button", { name: "Environment 5 stars" }));
    fireEvent.change(screen.getByPlaceholderText("Share more details"), {
      target: { value: "Updated review" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() => {
      expect(updateReview).toHaveBeenCalledWith(127, {
        rating: 5,
        technical_rating: 5,
        attitude_rating: 5,
        environment_rating: 5,
        comment: "Updated review",
      });
    });
    expect(createReview).not.toHaveBeenCalled();
    expect(toast.success).toHaveBeenCalledWith("Review updated");
    expect(await screen.findByText("Updated review")).toBeInTheDocument();
  });

  it("opens the rating and review dialog from a completed booking", async () => {
    renderBookingDetail(makeCompletedBooking({
      payments: [
        { id: 1, kind: "deposit", amount: "20.00", currency: "usd", status: "paid" },
        { id: 2, kind: "final", amount: "85.00", currency: "usd", status: "succeeded" },
        { id: 3, kind: "tip", amount: "12.60", currency: "usd", status: "paid" },
      ],
    }));

    fireEvent.click(await screen.findByRole("button", { name: "Review" }));

    expect(screen.getByRole("heading", { name: "Rating and review" })).toBeInTheDocument();
    expect(screen.getByText("Overall rating")).toBeInTheDocument();
    expect(screen.getByText("Technical skill")).toBeInTheDocument();
    expect(screen.getByText("Attitude")).toBeInTheDocument();
    expect(screen.getByText("Environment")).toBeInTheDocument();
  });

  it("submits a rating and review", async () => {
    const initialBooking = makeCompletedBooking({
      payments: [
        { id: 1, kind: "deposit", amount: "20.00", currency: "usd", status: "paid" },
        { id: 2, kind: "final", amount: "85.00", currency: "usd", status: "succeeded" },
        { id: 3, kind: "tip", amount: "12.60", currency: "usd", status: "paid" },
      ],
    });
    vi.mocked(getBookingDetail)
      .mockResolvedValueOnce(initialBooking)
      .mockResolvedValueOnce({
        ...initialBooking,
        review: {
          id: 11,
          rating: 5,
          technical_rating: 5,
          attitude_rating: 5,
          environment_rating: 5,
          comment: "Excellent service",
          created_at: "2026-05-24T10:00:00Z",
        },
      });
    vi.mocked(createReview).mockResolvedValueOnce({ ok: true, review_id: 11 });

    render(
      <MemoryRouter initialEntries={["/account/bookings/127"]}>
        <Routes>
          <Route path="/account/bookings/:bookingId" element={<BookingDetail />} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Review" }));
    fireEvent.change(screen.getByPlaceholderText("Share more details"), {
      target: { value: "Excellent service" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() => {
      expect(createReview).toHaveBeenCalledWith(127, {
        rating: 5,
        technical_rating: 5,
        attitude_rating: 5,
        environment_rating: 5,
        comment: "Excellent service",
      });
    });
    expect(await screen.findByText("Our recommendation")).toBeInTheDocument();
    expect(screen.getByText("Booking for May")).toBeInTheDocument();
    expect(screen.getByText("Service completed and reviewed")).toBeInTheDocument();
    expect(screen.getByText(/Full grooming - Mobile .* - Reviewed /)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Receipt" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Health report" })).not.toBeInTheDocument();
    expect(screen.queryByText("Tip your groomer?")).not.toBeInTheDocument();
  });

  it("lets the owner resume an open tip checkout with its original amount", async () => {
    renderBookingDetail(
      makeCompletedBooking({
        payments: [
          { id: 1, kind: "deposit", amount: "20.00", currency: "usd", status: "paid" },
          { id: 2, kind: "final", amount: "85.00", currency: "usd", status: "succeeded" },
          { id: 7, kind: "tip", amount: "12.60", currency: "usd", status: "open" },
        ],
      }),
    );
    vi.mocked(createTipSession).mockReturnValue(new Promise(() => {}));

    expect(await screen.findByText("Your tip payment was not completed. Continue to checkout or change the tip amount.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue tip payment" })).toBeEnabled();
    expect(screen.getByPlaceholderText("Enter tip")).toHaveValue(null);
    fireEvent.click(screen.getByRole("button", { name: "Continue tip payment" }));
    expect(createTipSession).toHaveBeenCalledWith(127, "12.60");
  });

  it("clears the tip button loading state when returning from checkout", async () => {
    renderBookingDetail(makeCompletedBooking({
      payments: [
        { id: 1, kind: "deposit", amount: "20.00", currency: "usd", status: "paid" },
        { id: 7, kind: "tip", amount: "12.60", currency: "usd", status: "open" },
      ],
    }));
    vi.mocked(createTipSession).mockReturnValue(new Promise(() => {}));

    fireEvent.click(await screen.findByRole("button", { name: "Continue tip payment" }));
    expect(createTipSession).toHaveBeenCalledWith(127, "12.60");

    fireEvent(window, new Event("pageshow"));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Continue tip payment" })).toBeEnabled();
      expect(getTipPaymentStatus).toHaveBeenCalledWith(127);
    });
  });

  it("lets the owner change the amount of an open tip checkout", async () => {
    renderBookingDetail(
      makeCompletedBooking({
        payments: [
          { id: 1, kind: "deposit", amount: "20.00", currency: "usd", status: "paid" },
          { id: 2, kind: "final", amount: "85.00", currency: "usd", status: "succeeded" },
          { id: 7, kind: "tip", amount: "12.60", currency: "usd", status: "open" },
        ],
      }),
    );
    vi.mocked(createTipSession).mockReturnValue(new Promise(() => {}));

    const tipOption = await screen.findByRole("button", { name: "20% - 21.00$" });
    fireEvent.click(tipOption);

    fireEvent.click(screen.getByRole("button", { name: "Continue tip payment" }));
    expect(createTipSession).toHaveBeenCalledWith(127, "21.00");
  });

  it("keeps the tip entry disabled for a payment still processing", async () => {
    vi.mocked(getTipPaymentStatus).mockResolvedValue({ status: "verification_required" });
    renderBookingDetail(makeCompletedBooking({
      payments: [
        { id: 1, kind: "deposit", amount: "20.00", currency: "usd", status: "paid" },
        { id: 7, kind: "tip", amount: "12.60", currency: "usd", status: "processing" },
      ],
    }));

    expect(await screen.findByText("Your tip payment needs confirmation. Check its status before changing the amount.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Check tip payment" })).toBeEnabled();
    expect(screen.getByPlaceholderText("Enter tip")).toBeDisabled();
  });

  it("allows a new tip attempt after the previous checkout expires", async () => {
    vi.mocked(getTipPaymentStatus).mockResolvedValue({ status: "available" });
    renderBookingDetail(makeCompletedBooking({
      payments: [
        { id: 1, kind: "deposit", amount: "20.00", currency: "usd", status: "paid" },
        { id: 7, kind: "tip", amount: "12.60", currency: "usd", status: "open" },
      ],
    }));

    await waitFor(() => expect(getTipPaymentStatus).toHaveBeenCalledWith(127));
    expect(await screen.findByRole("button", { name: "Confirm & release Groomer" })).toBeEnabled();
  });

  it("checks Stripe after returning from checkout even if the initial detail has no tip row", async () => {
    sessionStorage.setItem("tip-checkout-127", "1");
    vi.mocked(getTipPaymentStatus).mockResolvedValue({ status: "verification_required" });
    renderBookingDetail(makeCompletedBooking());

    await waitFor(() => expect(getTipPaymentStatus).toHaveBeenCalledWith(127));
    expect(screen.getByRole("button", { name: "Check tip payment" })).toBeEnabled();
    expect(createTipSession).not.toHaveBeenCalled();
  });

  it("lets the owner safely recheck an uncertain direct tip payment", async () => {
    vi.mocked(getTipPaymentStatus).mockResolvedValue({ status: "verification_required" });
    renderBookingDetail(makeCompletedBooking({
      payments: [
        { id: 1, kind: "deposit", amount: "20.00", currency: "usd", status: "paid" },
        { id: 7, kind: "tip", amount: "12.60", currency: "usd", status: "processing", retryable: true },
      ],
    }));
    expect(await screen.findByText("Your tip payment needs confirmation. Check its status before changing the amount.")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Enter tip")).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Check tip payment" }));
    expect(getTipPaymentStatus).toHaveBeenCalledWith(127);
    expect(createTipSession).not.toHaveBeenCalled();
  });

  it("submits a review for a completed booking", async () => {
    const initialBooking = makeCompletedBooking({
      payments: [
        { id: 1, kind: "deposit", amount: "20.00", currency: "usd", status: "paid" },
        { id: 2, kind: "final", amount: "85.00", currency: "usd", status: "succeeded" },
        { id: 3, kind: "tip", amount: "12.60", currency: "usd", status: "paid" },
      ],
    });
    vi.mocked(getBookingDetail)
      .mockResolvedValueOnce(initialBooking)
      .mockResolvedValueOnce({
        ...initialBooking,
        review: {
          id: 9,
          rating: 5,
          technical_rating: 5,
          attitude_rating: 5,
          environment_rating: 5,
          comment: "Great service",
          created_at: "2026-05-24T10:00:00Z",
        },
      });
    vi.mocked(createReview).mockResolvedValue({ ok: true, review_id: 9 });

    render(
      <MemoryRouter initialEntries={["/account/bookings/127"]}>
        <Routes>
          <Route path="/account/bookings/:bookingId" element={<BookingDetail />} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Review" }));
    fireEvent.change(await screen.findByPlaceholderText("Share more details"), {
      target: { value: "Great service" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() => {
      expect(createReview).toHaveBeenCalledWith(127, {
        rating: 5,
        technical_rating: 5,
        attitude_rating: 5,
        environment_rating: 5,
        comment: "Great service",
      });
    });
    expect(toast.success).toHaveBeenCalledWith("Review submitted");
  });
});
