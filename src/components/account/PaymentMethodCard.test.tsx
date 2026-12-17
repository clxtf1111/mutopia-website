import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PaymentMethodCard from "./PaymentMethodCard";
import { getPaymentMethods } from "@/lib/api";

vi.mock("@/lib/api", () => ({ getPaymentMethods: vi.fn() }));

const getMethods = vi.mocked(getPaymentMethods);
const card = (id: number, last4: string, created_at: string) => ({
  id: String(id),
  is_default: false,
  last4,
  created_at,
  brand: "visa",
});

describe("PaymentMethodCard", () => {
  beforeEach(() => vi.resetAllMocks());

  it("loads all pages, masks cards and displays newest first without inventing a default", async () => {
    getMethods
      .mockResolvedValueOnce({
        items: [card(2, "5678", "2026-02-01")],
        total: 2,
        page: 1,
        page_size: 100,
      })
      .mockResolvedValueOnce({
        items: [card(1, "1234", "2026-01-01")],
        total: 2,
        page: 2,
        page_size: 100,
      });
    render(<PaymentMethodCard />);
    await screen.findByText("**** **** **** 1234");
    expect(getMethods).toHaveBeenNthCalledWith(2, { page: 2, page_size: 100 });
    const cards = screen.getAllByText(/^\*{4} \*{4} \*{4} /);
    expect(cards.map((item) => item.textContent)).toEqual([
      "**** **** **** 5678",
      "**** **** **** 1234",
    ]);
    expect(screen.queryByText("Default")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Modify" })).toBeEnabled();
    expect(
      screen.queryByRole("button", { name: "Delete payment method" })
    ).not.toBeInTheDocument();
  });

  it("displays recent cards without a default badge", async () => {
    getMethods.mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      page_size: 100,
      recent_cards: [{ brand: "visa", last4: "9288" }],
    });
    render(<PaymentMethodCard />);
    expect(await screen.findByText("Recently used cards")).toBeInTheDocument();
    expect(screen.getByText("**** **** **** 9288")).toBeInTheDocument();
    expect(screen.queryByText("Default")).not.toBeInTheDocument();
  });

  it("keeps recent cards visible when saved methods are unavailable", async () => {
    getMethods.mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      page_size: 100,
      recent_cards: [{ brand: "visa", last4: "9288" }],
      saved_methods_unavailable: true,
    });
    render(<PaymentMethodCard />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to load payment methods.");
    expect(screen.getByText("**** **** **** 9288")).toBeInTheDocument();
  });

  it("marks the default supplied by Stripe", async () => {
    getMethods.mockResolvedValue({
      items: [{ ...card(1, "9288", "2026-01-01"), is_default: true }],
      total: 1,
      page: 1,
      page_size: 100,
    });
    render(<PaymentMethodCard />);
    expect(await screen.findByText("Default")).toBeInTheDocument();
    expect(screen.getByText("**** **** **** 9288")).toBeInTheDocument();
    expect(screen.getByText("VISA")).toBeInTheDocument();
  });

  it("hides the entire card until payment methods finish loading", async () => {
    let resolve!: (
      value: Awaited<ReturnType<typeof getPaymentMethods>>
    ) => void;
    getMethods.mockReturnValue(
      new Promise((done) => {
        resolve = done;
      })
    );
    const { container } = render(<PaymentMethodCard />);
    expect(container).toBeEmptyDOMElement();
    resolve({
      items: [card(1, "1234", "2026-01-01")],
      total: 1,
      page: 1,
      page_size: 100,
    });
    await screen.findByText("**** **** **** 1234");
  });

  it("allows opening Stripe when no payment methods are saved", async () => {
    const request = Promise.resolve({
      items: [],
      total: 0,
      page: 1,
      page_size: 100,
    });
    getMethods.mockReturnValue(request);
    render(<PaymentMethodCard />);
    await act(async () => {
      await request;
    });
    expect(screen.getByText("No saved payment methods.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Modify" })).toBeEnabled();
  });

  it("shows a retryable error instead of hiding a failed request", async () => {
    getMethods.mockRejectedValueOnce(new Error("Unavailable"));
    getMethods.mockResolvedValueOnce({
      items: [card(1, "1234", "2026-01-01")],
      total: 1,
      page: 1,
      page_size: 100,
    });
    render(<PaymentMethodCard />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Unable to load payment methods."
    );
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await screen.findByText("**** **** **** 1234");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
