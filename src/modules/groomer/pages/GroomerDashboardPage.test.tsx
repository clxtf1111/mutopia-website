import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import GroomerDashboardPage from "./GroomerDashboardPage";
import {
  type BookingDetailOut,
  completeGroomerService,
  getCheckInObservation,
  getAddOns,
  getGroomerBookingDetail,
  getGroomerCurrentBooking,
  getGroomerDashboardSummary,
  getGroomerPerformance,
  getGroomerPendingBookingInvitations,
  groomerPortalCheckIn,
  saveCheckInObservation,
  submitGroomerCheckUpCheckout,
  terminateGroomerService,
  uploadCheckInObservationPhoto,
} from "@/lib/api";
import { useGroomerDashboardStore } from "@/modules/groomer/groomerStore";

function PerformanceRoute() {
  const location = useLocation();
  return <div>Performance review route {location.search}</div>;
}

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();

  return {
    ...actual,
    buildImageUrl: vi.fn((value: string) => value),
    completeGroomerService: vi.fn(),
    getCheckInObservation: vi.fn(),
    getAddOns: vi.fn(),
    getGroomerBookingDetail: vi.fn(),
    getGroomerCurrentBooking: vi.fn(),
    getGroomerDashboardSummary: vi.fn(),
    getGroomerPerformance: vi.fn(),
    getGroomerPendingBookingInvitations: vi.fn(),
    groomerPortalCheckIn: vi.fn(),
    saveCheckInObservation: vi.fn(),
    submitGroomerCheckUpCheckout: vi.fn(),
    terminateGroomerService: vi.fn(),
    uploadCheckInObservationPhoto: vi.fn(),
  };
});

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), {
    error: vi.fn(),
    success: vi.fn(),
  }),
}));

describe("GroomerDashboardPage complete service", () => {
  const selectBeforePhoto = async () => {
    const input = document.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement | null;
    expect(input).not.toBeNull();
    if (!input) return;
    fireEvent.change(input, {
      target: {
        files: [new File(["photo"], "before.jpg", { type: "image/jpeg" })],
      },
    });
    await waitFor(() => {
      expect(uploadCheckInObservationPhoto).toHaveBeenCalled();
    });
    expect(
      await screen.findByRole("img", { name: "before.jpg" })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("dialog", { name: /Image Preview:/ })
    ).not.toBeInTheDocument();
  };

  const advanceFromPhoto = async () => {
    fireEvent.click(await screen.findByRole("button", { name: "Next" }));
    await waitFor(() => expect(saveCheckInObservation).toHaveBeenCalled());
    await screen.findByText("Verify weight with pet owner");
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCheckInObservation).mockResolvedValue({
      id: null,
      arrival_note: "",
      locked: false,
      photos: [],
    });
    vi.mocked(saveCheckInObservation).mockResolvedValue({
      id: 1,
      arrival_note: "",
      locked: false,
      photos: [],
    });
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
    vi.mocked(getGroomerPerformance).mockResolvedValue({
      score: "92.00",
      level: "level_a",
      level_label: "Gold Groomer",
      service_fee_rate: "0.15",
      breakdown: {
        customer_rating: "18.40",
      },
      recent_feedback: [],
    });
    useGroomerDashboardStore.setState({
      nextAppointment: null,
      bookingRequest: null,
      bookingRequests: [],
      dailyGoal: {
        completed: 0,
        total: 0,
        ratingCompletedCount: 0,
        ratingJobCount: 0,
        completionRate: "0%",
        remainingAmount: "$0",
        goalAmount: "$0",
        currentAmount: "$0",
        isUnavailable: false,
      },
      metrics: {
        partnerScore: "-",
        rating: "-",
      },
      isLoadingDashboard: false,
      hasLoadedDashboard: false,
      isStartingTravel: false,
      isCancelingTravel: false,
      isCheckingIn: false,
      isStartingGrooming: false,
      isCompletingService: false,
      isTerminatingService: false,
    });
  });

  it("checks in on arrival and opens check up only from the next action", async () => {
    vi.mocked(getGroomerDashboardSummary).mockResolvedValue({});
    vi.mocked(getGroomerPendingBookingInvitations).mockResolvedValue([]);
    vi.mocked(getGroomerCurrentBooking).mockResolvedValue({
      id: 123,
      status: "traveling",
      pet_name: "Momo",
      pet_breed: "Poodle",
      service_name: "Full grooming",
    });
    vi.mocked(getAddOns).mockResolvedValue([]);
    vi.mocked(groomerPortalCheckIn).mockResolvedValue({ ok: true });

    render(
      <MemoryRouter>
        <GroomerDashboardPage />
      </MemoryRouter>
    );

    fireEvent.click(await screen.findByRole("button", { name: "I'm arrived" }));
    await waitFor(() => expect(groomerPortalCheckIn).toHaveBeenCalledWith(123));
    expect(
      screen.queryByRole("dialog", { name: "Groomer check up" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Start grooming/i })
    ).not.toBeInTheDocument();
    expect(screen.getByText("UP NEXT")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Check up" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Total estimation for the service" })
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Verify package and add-on")
    ).not.toBeInTheDocument();

    fireEvent.click(
      await screen.findByRole("button", { name: "Check up Momo" })
    );
    expect(
      await screen.findByRole("dialog", { name: "Groomer check up" })
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Close groomer check up dialog" })
    );
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "Groomer check up" })
      ).not.toBeInTheDocument()
    );
    fireEvent.click(screen.getByRole("button", { name: "Check up Momo" }));
    expect(
      await screen.findByRole("dialog", { name: "Groomer check up" })
    ).toBeInTheDocument();
  });

  it("restores the start service action after a completed check up", async () => {
    vi.mocked(getGroomerDashboardSummary).mockResolvedValue({});
    vi.mocked(getGroomerPendingBookingInvitations).mockResolvedValue([]);
    vi.mocked(getGroomerCurrentBooking).mockResolvedValue({
      id: 123,
      status: "checked_in",
      has_check_up: true,
      pet_name: "Momo",
      pet_breed: "Poodle",
      service_name: "Full grooming",
    });

    render(
      <MemoryRouter>
        <GroomerDashboardPage />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole("button", { name: "Start grooming" })
    ).toBeEnabled();
    expect(
      screen.getByRole("heading", { name: "Checking Momo" })
    ).toBeInTheDocument();
    expect(screen.getByText("Verify package and add-on")).toBeInTheDocument();
  });

  it("keeps prior personalization alongside a paid check-up after refresh", async () => {
    vi.mocked(getGroomerDashboardSummary).mockResolvedValue({});
    vi.mocked(getGroomerPendingBookingInvitations).mockResolvedValue([]);
    vi.mocked(getGroomerCurrentBooking).mockResolvedValue({
      id: 102, status: "checked_in", has_check_up: true,
      pet_name: "Momo", service_name: "Full grooming",
    });
    vi.mocked(getGroomerBookingDetail).mockResolvedValue({
      id: 102, status: "checked_in", package_amount: "124.53", addons_amount: "22.00",
      mobile_van_service_amount: "25.00", safety_insurance_amount: "10.00",
      membership_fee: "0.00", discount_rate: "1.00", discount_amount: "0.00",
      coupon_amount: "0.00", payable_amount: "166.30", deposit_amount: "0.00",
      final_amount: "166.30", package_snapshot: { service_name: "Full grooming", manual_amount: "5.00" },
      addons_snapshot: [{ id: 2, name: "De-shedding treatment", price: "10.00" },
        { id: 5, name: "Anal Gland Expression", price: "12.00" }],
      adjustments: [{ id: 12, kind: "check_up", status: "paid", amount: "11.34",
        created_at: "2026-10-24T13:18:25Z",
        details: { original_package_snapshot: { service_name: "Full grooming", package_price: "124.53", manual_amount: "5.00" },
          original_addons_snapshot: [{ id: 2, name: "De-shedding treatment", price: "10.00" }] },
        display_items: [{ label: "Anal Gland Expression", amount: "12.00" }],
      }],
    } as BookingDetailOut);

    render(<MemoryRouter><GroomerDashboardPage /></MemoryRouter>);

    expect(await screen.findByText("Check-in adjustment")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Total estimation for the service\s*\$186\.53/ })).toBeInTheDocument();
    expect(screen.getByText("Personalization")).toBeInTheDocument();
    expect(screen.getAllByText("Anal Gland Expression")).toHaveLength(1);
    expect(screen.getAllByText("Subtotal")).toHaveLength(3);
  });

  it("disables start grooming while a check-up adjustment awaits payment", async () => {
    vi.mocked(getGroomerDashboardSummary).mockResolvedValue({});
    vi.mocked(getGroomerPendingBookingInvitations).mockResolvedValue([]);
    vi.mocked(getGroomerCurrentBooking).mockResolvedValue({
      id: 123,
      status: "checkup_adjustment_pending",
      has_check_up: true,
      pet_name: "Momo",
      service_name: "Full grooming",
    });

    render(
      <MemoryRouter>
        <GroomerDashboardPage />
      </MemoryRouter>
    );

    const button = await screen.findByRole("button", {
      name: "Start grooming",
    });
    expect(button).toBeDisabled();
  });

  it("requests Mutopia intervention without sending the entered refund amount", async () => {
    vi.mocked(getGroomerDashboardSummary).mockResolvedValue({});
    vi.mocked(getGroomerPendingBookingInvitations).mockResolvedValue([]);
    vi.mocked(getGroomerBookingDetail).mockResolvedValue({
      id: 123,
      status: "in_progress",
    } as BookingDetailOut);
    vi.mocked(getGroomerCurrentBooking).mockResolvedValue({
      id: 123,
      status: "in_progress",
      pet_name: "Momo",
      service_name: "Full grooming",
    });
    vi.mocked(terminateGroomerService).mockResolvedValue({ ok: true });

    render(<MemoryRouter><GroomerDashboardPage /></MemoryRouter>);

    fireEvent.click(await screen.findByRole("button", { name: "Service Terminated" }));
    fireEvent.change(screen.getByPlaceholderText("Enter your reason"), { target: { value: "Pet distress" } });
    fireEvent.change(screen.getByPlaceholderText("Enter price"), { target: { value: "90.00" } });
    fireEvent.click(screen.getByText("Mutopia intervention required"));
    expect(screen.queryByPlaceholderText("Enter price")).not.toBeInTheDocument();
    expect(screen.getByText("Mutopia will review the issue and decide the refund.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() => expect(terminateGroomerService).toHaveBeenCalledWith(123, {
      reason: "Pet distress",
      description: "",
      refundable_service_fee: "0",
      resolution: "mutopia_intervention",
    }));
  });

  it("calls complete service and updates the dashboard card when the button is clicked", async () => {
    vi.mocked(getGroomerDashboardSummary)
      .mockResolvedValueOnce({
        daily_goal_jobs: 5,
        completed_jobs: 2,
        rating_job_count: 4,
        rating_completed_count: 2,
        completion_rate: "50.00",
        daily_goal_amount: "200.00",
        current_amount: "80.00",
      })
      .mockResolvedValueOnce({
        daily_goal_jobs: 5,
        completed_jobs: 3,
        rating_job_count: 4,
        rating_completed_count: 3,
        completion_rate: "75.00",
        daily_goal_amount: "200.00",
        current_amount: "145.00",
      });
    vi.mocked(getGroomerPendingBookingInvitations).mockResolvedValue([]);
    vi.mocked(getGroomerBookingDetail).mockResolvedValue({
      id: 123,
      status: "in_progress",
      package_amount: "95.00",
      addons_amount: "0.00",
      membership_fee: "0.00",
      discount_rate: "0",
      discount_amount: "0.00",
      coupon_amount: "0.00",
      payable_amount: "95.00",
      deposit_amount: "20.00",
      final_amount: "95.00",
    } as BookingDetailOut);
    vi.mocked(getGroomerCurrentBooking).mockResolvedValue({
      id: 123,
      status: "in_progress",
      pet_name: "Momo",
      pet_breed: "Poodle",
      service_name: "Full grooming",
    });
    vi.mocked(completeGroomerService).mockResolvedValue({
      ok: true,
      status: "pending_report",
      total_service_minutes: 45,
    });

    render(
      <MemoryRouter>
        <GroomerDashboardPage />
      </MemoryRouter>
    );

    expect(await screen.findByText("92/100")).toBeInTheDocument();
    expect(screen.getByText("4.6")).toBeInTheDocument();

    fireEvent.click(
      await screen.findByRole("button", { name: /finish grooming/i })
    );

    await waitFor(() => {
      expect(completeGroomerService).toHaveBeenCalledWith(123);
    });
    expect(
      await screen.findByText("3 of 5 jobs completed")
    ).toBeInTheDocument();
    expect(
      screen.getByText("Goal: $200.00 • Current: $145.00")
    ).toBeInTheDocument();
    expect(await screen.findByText("Pending report")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Let's finish AI health report" })
    ).toBeInTheDocument();
  });

  it("shows a pending report only once when it is also the current booking", async () => {
    vi.mocked(getGroomerDashboardSummary).mockResolvedValue({});
    vi.mocked(getGroomerPendingBookingInvitations).mockResolvedValue([]);
    const report = {
      id: 102,
      status: "pending_report",
      pet_name: "Hugui",
      pet_breed: "Affenpinscher",
      service_name: "Full grooming",
    };
    vi.mocked(getGroomerCurrentBooking).mockResolvedValue({
      booking: report,
      pending_reports: [report],
      report_interactions: [],
    });

    render(<MemoryRouter><GroomerDashboardPage /></MemoryRouter>);

    expect(await screen.findByRole("button", { name: "Let's finish AI health report" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Let's finish AI health report" })).toHaveLength(1);
  });

  it("opens the photo health inspection flow from a completed booking", async () => {
    vi.mocked(getGroomerDashboardSummary).mockResolvedValue({});
    vi.mocked(getGroomerPendingBookingInvitations).mockResolvedValue([]);
    vi.mocked(getGroomerBookingDetail).mockResolvedValue({
      id: 123,
      status: "completed",
      package_amount: "95.00",
      addons_amount: "0.00",
      membership_fee: "0.00",
      discount_rate: "0",
      discount_amount: "0.00",
      coupon_amount: "0.00",
      payable_amount: "95.00",
      deposit_amount: "20.00",
      final_amount: "95.00",
    } as BookingDetailOut);
    vi.mocked(getGroomerCurrentBooking).mockResolvedValue({
      id: 123,
      status: "completed",
      pet_name: "Momo",
      pet_breed: "Poodle",
      service_name: "Full grooming",
    });
    render(
      <MemoryRouter initialEntries={["/groomer/dashboard"]}>
        <Routes>
          <Route path="/groomer/dashboard" element={<GroomerDashboardPage />} />
          <Route
            path="/groomer/bookings/:bookingId/photo-health-inspection"
            element={<div>Photo health inspection route</div>}
          />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.click(
      await screen.findByRole("button", { name: "Fill report for Momo" })
    );
    expect(
      await screen.findByText("Photo health inspection route")
    ).toBeInTheDocument();
  });

  it("shows the handover checkout card after the report is published", async () => {
    vi.mocked(getGroomerDashboardSummary).mockResolvedValue({});
    vi.mocked(getGroomerPendingBookingInvitations).mockResolvedValue([]);
    vi.mocked(getGroomerBookingDetail).mockResolvedValue({
      id: 123,
      status: "completed",
    } as BookingDetailOut);
    vi.mocked(getGroomerCurrentBooking).mockResolvedValue({
      id: 123,
      status: "completed",
      pet_name: "Momo",
      pet_breed: "Poodle",
      service_name: "Full grooming",
      has_published_health_report: true,
    });
    render(
      <MemoryRouter>
        <GroomerDashboardPage />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole("heading", { name: "Handover & Checkout" })
    ).toBeInTheDocument();
    expect(
      screen.getByText("All done. Waiting for client confirmation.")
    ).toBeInTheDocument();
    const addReviewButton = screen.getByRole("button", {
      name: "Add a quick review",
    });
    expect(addReviewButton).toBeInTheDocument();
    fireEvent.click(addReviewButton);
    expect(toast).toHaveBeenCalledWith("Waiting for the client's review.");
  });

  it("shows the reviewed completion card when the booking has a review", async () => {
    vi.mocked(getGroomerDashboardSummary).mockResolvedValue({});
    vi.mocked(getGroomerPendingBookingInvitations).mockResolvedValue([]);
    vi.mocked(getGroomerBookingDetail).mockResolvedValue({
      id: 123,
      status: "completed",
      package_amount: "95.00",
      addons_amount: "0.00",
      membership_fee: "0.00",
      discount_rate: "0",
      discount_amount: "0.00",
      coupon_amount: "0.00",
      payable_amount: "95.00",
      deposit_amount: "20.00",
      final_amount: "95.00",
      review: {
        id: 9,
        rating: 5,
        comment:
          "Amazing job! Max looks fantastic and seems so happy. Thank you!",
        tip_amount: "15.00",
        created_at: "2026-05-24T10:00:00Z",
      },
    } as BookingDetailOut);
    vi.mocked(getGroomerCurrentBooking).mockResolvedValue({
      id: 123,
      status: "completed",
      pet_name: "Max",
      pet_breed: "Poodle",
      owner_name: "Emma Johnson",
      service_name: "Full grooming",
    });

    render(
      <MemoryRouter initialEntries={["/groomer/dashboard"]}>
        <Routes>
          <Route path="/groomer/dashboard" element={<GroomerDashboardPage />} />
          <Route path="/groomer/account/performance" element={<PerformanceRoute />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText("Service completed!")).toBeInTheDocument();
    expect(screen.getByText("Emma Johnson rated you")).toBeInTheDocument();
    expect(screen.getByText("+ $15.00")).toBeInTheDocument();
    expect(
      screen.getByText("Groomers who leave a review get 2x more", {
        exact: false,
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Add a quick review" })
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add a quick review" }));
    expect(await screen.findByText("Performance review route ?reviewId=9")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "View next job" })
    ).not.toBeInTheDocument();
  });

  it("preselects existing add-ons in groomer check up and submits them back", async () => {
    vi.mocked(getGroomerDashboardSummary).mockResolvedValue({});
    vi.mocked(getGroomerPendingBookingInvitations).mockResolvedValue([]);
    vi.mocked(getGroomerBookingDetail).mockResolvedValue({
      id: 123,
      status: "checked_in",
      package_amount: "95.00",
      addons_amount: "12.00",
      membership_fee: "0.00",
      discount_rate: "0",
      discount_amount: "0.00",
      coupon_amount: "0.00",
      payable_amount: "107.00",
      deposit_amount: "20.00",
      final_amount: "107.00",
      addons_snapshot: [{ id: 7, name: "Selected add-on", quantity: 2, price: "12.00" }],
    } as BookingDetailOut);
    vi.mocked(getGroomerCurrentBooking).mockResolvedValue({
      id: 123,
      status: "checked_in",
      pet_name: "Momo",
      pet_breed: "Poodle",
      service_name: "Full grooming",
    });
    vi.mocked(uploadCheckInObservationPhoto).mockResolvedValue({
      id: 55,
      url: "/media/checkup/photo.jpg",
      original_filename: "before.jpg",
      source_mime_type: "image/jpeg",
      normalized_mime_type: "image/jpeg",
      size_bytes: 5,
    });
    vi.mocked(getAddOns).mockResolvedValue([
      { id: 1, name: "A", price: "1.00", is_variable: false },
      { id: 2, name: "B", price: "1.00", is_variable: false },
      { id: 3, name: "C", price: "1.00", is_variable: false },
      { id: 4, name: "D", price: "1.00", is_variable: false },
      { id: 5, name: "E", price: "1.00", is_variable: false },
      { id: 6, name: "F", price: "1.00", is_variable: false },
      { id: 7, name: "Selected add-on", price: "12.00", is_variable: false },
    ]);
    vi.mocked(submitGroomerCheckUpCheckout).mockResolvedValue({
      ok: true,
      request_ids: [1],
      amount: "0.00",
      status: "no_change",
    });

    render(
      <MemoryRouter>
        <GroomerDashboardPage />
      </MemoryRouter>
    );

    fireEvent.click(
      await screen.findByRole("button", { name: "Check up Momo" })
    );
    await selectBeforePhoto();
    await advanceFromPhoto();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => {
      expect(screen.getAllByText("Selected add-on").length).toBeGreaterThan(0);
    });
    expect(screen.queryByRole("spinbutton", { name: "Selected add-on quantity" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() => {
      expect(submitGroomerCheckUpCheckout).toHaveBeenCalledWith(
        123,
        expect.objectContaining({
          add_on_ids: [7],
          add_on_quantities: { 7: 1 },
          weight_value: undefined,
        })
      );
    });
  });

  it("updates verify package and add-on immediately after check up submit", async () => {
    vi.mocked(getGroomerDashboardSummary).mockResolvedValue({});
    vi.mocked(getGroomerPendingBookingInvitations).mockResolvedValue([]);
    vi.mocked(getGroomerBookingDetail).mockResolvedValue({
      id: 123,
      status: "checked_in",
      package_amount: "95.00",
      addons_amount: "0.00",
      membership_fee: "0.00",
      discount_rate: "0",
      discount_amount: "0.00",
      coupon_amount: "0.00",
      payable_amount: "95.00",
      deposit_amount: "20.00",
      final_amount: "95.00",
      package_snapshot: {
        service_name: "Full grooming",
      },
    } as BookingDetailOut);
    vi.mocked(getGroomerCurrentBooking).mockResolvedValue({
      id: 123,
      status: "checked_in",
      pet_name: "Momo",
      pet_breed: "Poodle",
      service_name: "Full grooming",
    });
    vi.mocked(uploadCheckInObservationPhoto).mockResolvedValue({
      id: 56,
      url: "/media/checkup/photo.jpg",
      original_filename: "before.jpg",
      source_mime_type: "image/jpeg",
      normalized_mime_type: "image/jpeg",
      size_bytes: 5,
    });
    vi.mocked(getAddOns).mockResolvedValue([
      { id: 8, name: "Special add-on", price: "12.00", is_variable: false },
    ]);
    vi.mocked(submitGroomerCheckUpCheckout).mockResolvedValue({
      ok: true,
      request_ids: [1],
      amount: "20.00",
      status: "client_confirmation_required",
      final_amount: "115.00",
      display_items: [
        { label: "Package adjustment", amount: "8.00" },
        { label: "Special add-on", amount: "12.00" },
      ],
    });

    render(
      <MemoryRouter>
        <GroomerDashboardPage />
      </MemoryRouter>
    );

    fireEvent.click(
      await screen.findByRole("button", { name: "Check up Momo" })
    );
    await selectBeforePhoto();
    await advanceFromPhoto();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(await screen.findByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() => {
      expect(submitGroomerCheckUpCheckout).toHaveBeenCalledWith(
        123,
        expect.objectContaining({
          add_on_ids: [8],
        })
      );
    });

    expect(await screen.findByText("$115.00")).toBeInTheDocument();
    expect(getGroomerCurrentBooking).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Package adjustment")).toBeInTheDocument();
    expect(screen.getByText("$8.00")).toBeInTheDocument();
    expect(screen.getByText("$20.00")).toBeInTheDocument();
    expect(screen.getByText("Verify package and add-on")).toBeInTheDocument();
    expect(screen.getAllByText("Special add-on")).toHaveLength(1);
    expect(screen.getAllByText("Subtotal")).toHaveLength(2);
    const estimateToggle = screen.getByRole("button", {
      name: /Total estimation for the service\s*\$115\.00/,
    });
    expect(estimateToggle).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(estimateToggle);
    expect(estimateToggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(estimateToggle);
    expect(estimateToggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.queryByText("Additional charge")).not.toBeInTheDocument();
    expect(screen.queryByText("GST")).not.toBeInTheDocument();
    expect(
      screen.queryByText("Waiting for client payment")
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Service paid 2")).not.toBeInTheDocument();
    expect(screen.queryByText("Subtotal 2")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Start grooming" })
    ).toBeDisabled();
  });

  it("shows the removed add-on refund after check-up submission", async () => {
    vi.mocked(getGroomerDashboardSummary).mockResolvedValue({});
    vi.mocked(getGroomerPendingBookingInvitations).mockResolvedValue([]);
    vi.mocked(getGroomerBookingDetail).mockResolvedValue({
      id: 123,
      status: "checked_in",
      package_amount: "95.00",
      addons_amount: "8.00",
      membership_fee: "0.00",
      discount_rate: "0",
      discount_amount: "0.00",
      coupon_amount: "0.00",
      payable_amount: "103.00",
      deposit_amount: "20.00",
      final_amount: "103.00",
      addons_snapshot: [
        { id: 8, quantity: 1, price: "4.00" },
        { id: 7, name: "Selected add-on", quantity: 1, price: "8.00" },
      ],
      package_snapshot: {
        service_name: "Full grooming",
      },
    } as BookingDetailOut);
    vi.mocked(getGroomerCurrentBooking).mockResolvedValue({
      id: 123,
      status: "checked_in",
      pet_name: "Momo",
      pet_breed: "Poodle",
      service_name: "Full grooming",
    });
    vi.mocked(uploadCheckInObservationPhoto).mockResolvedValue({
      id: 57,
      url: "/media/checkup/photo.jpg",
      original_filename: "before.jpg",
      source_mime_type: "image/jpeg",
      normalized_mime_type: "image/jpeg",
      size_bytes: 5,
    });
    vi.mocked(getAddOns).mockResolvedValue([
      { id: 7, name: "Selected add-on", price: "8.00", is_variable: false },
    ]);
    vi.mocked(submitGroomerCheckUpCheckout).mockResolvedValue({
      ok: true,
      request_ids: [1],
      amount: "-8.00",
      status: "client_confirmation_required",
      final_amount: "95.00",
      display_items: [{ label: "Selected add-on", amount: "-8.00" }],
    });

    render(
      <MemoryRouter>
        <GroomerDashboardPage />
      </MemoryRouter>
    );

    fireEvent.click(
      await screen.findByRole("button", { name: "Check up Momo" })
    );
    await selectBeforePhoto();
    await advanceFromPhoto();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(await screen.findByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));

    expect(await screen.findByText("Verify package and add-on")).toBeInTheDocument();
    expect(screen.getByRole("button", {
      name: /Total estimation for the service\s*\$95\.00/,
    })).toBeInTheDocument();
    expect(screen.getByText("Check-in adjustment")).toBeInTheDocument();
    expect(screen.getAllByText("Selected add-on")).toHaveLength(2);
    expect(screen.getAllByText("-$8.00")).toHaveLength(2);
  });
});
