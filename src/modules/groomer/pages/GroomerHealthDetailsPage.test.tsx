import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import GroomerHealthDetailsPage, { getGroomerHealthDetailsAvatarUrl, hasCurrentHealthReport } from "./GroomerHealthDetailsPage";

vi.mock("@/lib/api", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/api")>(),
  getGroomerBookingDetail: async () => ({ id: 42 }),
  getInspectionPetNotes: async () => ({
    notes: [
      { booking_id: 42, body: "Note from this booking" },
      { booking_id: 23, body: "Use a quiet dryer", author_name: "Casey Lee", service_date: "2026-12-16" },
    ],
  }),
}));

it("shows the previous groomer's name and service date with the handover note", async () => {
  render(
    <MemoryRouter initialEntries={["/groomer/bookings/42/health-details"]}>
      <Routes>
        <Route path="/groomer/bookings/:bookingId/health-details" element={<GroomerHealthDetailsPage />} />
      </Routes>
    </MemoryRouter>,
  );

  expect(await screen.findByText("Use a quiet dryer")).toBeInTheDocument();
  expect(screen.getByText(/Casey Lee/)).toBeInTheDocument();
  expect(screen.getByText("2026-12-16")).toHaveAttribute("datetime", "2026-12-16");
  expect(screen.queryByText("Note from this booking")).not.toBeInTheDocument();
});

describe("getGroomerHealthDetailsAvatarUrl", () => {
  it("prefers the booking pet_avatar over snapshot fallback fields", () => {
    expect(
      getGroomerHealthDetailsAvatarUrl(
        { pet_avatar: "/media/pets/anonymous/temp/photos/dog-3_M5LJX4r.jpg" },
        {
          avatar_url: "/media/pets/anonymous/temp/photos/dog-default.jpg",
          primary_photo: "/media/pets/anonymous/temp/photos/dog-primary.jpg",
        }
      )
    ).toContain("/media/pets/anonymous/temp/photos/dog-3_M5LJX4r.jpg");
  });

  it("falls back to snapshot fields when booking pet_avatar is missing", () => {
    expect(
      getGroomerHealthDetailsAvatarUrl(null, {
        primary_photo: "/media/pets/anonymous/temp/photos/dog-primary.jpg",
      })
    ).toContain("/media/pets/anonymous/temp/photos/dog-primary.jpg");
  });

  it("shows the health report card whenever the API returns a report object", () => {
    expect(
      hasCurrentHealthReport({
        report_id: 12,
        grade: "not_enough_data",
        insights: "Some report text",
      })
    ).toBe(true);
  });
});
