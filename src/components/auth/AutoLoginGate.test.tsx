import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { expect, it, vi } from "vitest";
import AutoLoginGate from "./AutoLoginGate";

vi.mock("./LoginModal", () => ({
  LoginModal: ({ open, onSuccess }: { open: boolean; onSuccess: () => void }) =>
    open ? <button onClick={onSuccess}>Complete login</button> : null,
}));

it("returns a groomer to the booking from the confirmation link after login", async () => {
  const bookingPath = "/groomer/bookings/42/health-details";
  render(
    <MemoryRouter initialEntries={[{ pathname: "/", state: { from: bookingPath } }]}>
      <Routes>
        <Route path="/" element={<AutoLoginGate />} />
        <Route path={bookingPath} element={<h1>Booking 42</h1>} />
      </Routes>
    </MemoryRouter>,
  );

  fireEvent.click(await screen.findByRole("button", { name: "Complete login" }));
  expect(await screen.findByRole("heading", { name: "Booking 42" })).toBeInTheDocument();
});
