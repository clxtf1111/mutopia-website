import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { LoginModal } from "@/components/auth/LoginModal";

/**
 * Visitors arriving from mutopia.pet carry `?login=1`.
 * Automatically open the log in / sign up dialog so the transition feels
 * seamless (same page, only the domain changed), then strip the flag from
 * the URL so a refresh does not re-trigger the dialog.
 */
export default function AutoLoginGate() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { state } = useLocation();
  const from: unknown = state?.from;
  const groomerBooking = typeof from === "string" && /^\/groomer\/bookings\/\d+\/health-details$/.test(from)
    ? from
    : null;

  useEffect(() => {
    if (groomerBooking) {
      setOpen(true);
      return;
    }
    const url = new URL(window.location.href);
    if (url.searchParams.get("login") !== "1") return;

    url.searchParams.delete("login");
    const query = url.searchParams.toString();
    window.history.replaceState(
      window.history.state,
      "",
      url.pathname + (query ? "?" + query : "") + url.hash
    );
    setOpen(true);
  }, [groomerBooking]);

  return (
    <LoginModal
      open={open}
      onOpenChange={setOpen}
      onSuccess={() => {
        setOpen(false);
        if (groomerBooking) {
          navigate(groomerBooking, { replace: true });
          return;
        }
        navigate(window.matchMedia("(max-width: 639px)").matches ? "/account/companion" : "/account/dashboard");
      }}
    >
      <div />
    </LoginModal>
  );
}
