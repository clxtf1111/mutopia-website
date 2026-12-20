import { useState, useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
const imgIcon = "/images/logo.png";
import { Icon } from "@/components/common/Icon";
import { useAuthStore } from "@/components/auth/authStore";
import { useAccountStore } from "@/components/account/accountStore";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { type MeOut } from "@/lib/api";
import { useBookingStore } from "@/components/booking/bookingStore";
import { BrownOutlineButton, OrangeButton } from "@/components/common";
import { getEncryptedItem } from "@/lib/encryption";
import { STORAGE_KEYS } from "@/lib/storageKeys";
import NotificationsPopover from "./NotificationsPopover";
import AccountDropdown from "./AccountDropdown";
import BaseAccountHeaderShell from "./BaseAccountHeaderShell";
import { GlobalPetSwitcher } from "./GlobalPetSwitcher";

function Logo({ hideWordmarkOnMobile = false }: { hideWordmarkOnMobile?: boolean }) {
  return (
    <div className="h-[35px] relative shrink-0" data-name="Logo">
      <div className="bg-clip-padding border-0 border-transparent border-solid flex gap-[10.5px] h-[35px] items-center relative w-full">
        <div className="h-[39px] relative shrink-0 w-[35px]" data-name="Icon">
          <img
            alt="Mutopia Logo"
            className="absolute bg-clip-padding border-0 border-transparent border-solid inset-0 max-w-none object-50%-50% object-cover pointer-events-none size-full"
            src={imgIcon}
          />
          <div className="bg-clip-padding border-0 border-transparent border-solid h-[39px] w-[35px]" />
        </div>
        <div className={`relative shrink-0 ${hideWordmarkOnMobile ? "hidden sm:block" : ""}`} data-name="Mutopia">
          <div className="bg-clip-padding border-0 border-transparent border-solid flex gap-[10px] items-center justify-center relative">
            <p className="font-comfortaa font-bold leading-[28px] relative shrink-0 text-[#8b6357] text-[21px]">
              Mutopia pet
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function HeaderApp() {
  const user = useAuthStore((state) => state.user);
  const location = useLocation();
  const [isScrolled, setIsScrolled] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [pendingNavigation, setPendingNavigation] = useState<"home" | "back">("home");
  const navigate = useNavigate();
  const hasUnsavedChanges = useBookingStore((state) => state.hasUnsavedChanges);
  const reset = useBookingStore((state) => state.reset);
  const showMobilePetSwitcher = Boolean(user && location.pathname.startsWith("/account"));
  
  // Get user info from authStore (globally maintained)
  // Display logic: first check global state, if not found, load from localStorage
  const userInfo = useAuthStore((state) => state.userInfo);
  const setUserInfo = useAuthStore((state) => state.setUserInfo);

  // Load userInfo from localStorage if not in global state (following user's logic)
  useEffect(() => {
    const loadUserInfoFromStorage = async () => {
      // First check global state - if exists, use it directly
      if (userInfo) {
        return; // Already in global state, no need to load
      }

      // If not in global state, check localStorage
      if (user) {
        try {
          const userInfoStr = await getEncryptedItem(STORAGE_KEYS.USER_INFO);
          if (userInfoStr) {
            const parsed = JSON.parse(userInfoStr);
            // Check if it's MeOut type (has first_name or email, but not just name)
            if (parsed && typeof parsed === "object" && parsed.email) {
              if (parsed.first_name !== undefined || !parsed.name) {
                // It's MeOut type, load to global state
                setUserInfo(parsed as MeOut);
              } else {
                // Legacy User type, convert to MeOut
                const converted: MeOut = {
                  id: "",
                  email: parsed.email,
                  first_name: parsed.name.split(" ")[0] || null,
                  last_name: parsed.name.split(" ").slice(1).join(" ") || null,
                  birthday: null,
                  address: null,
                  receive_marketing_message: false,
                  role: "user",
                  is_email_verified: true,
                  invite_code: null,
                  is_member: false,
                  is_groomer: false,
                };
                setUserInfo(converted);
              }
            }
          }
        } catch (e) {
          console.warn("Failed to load userInfo from localStorage:", e);
        }
      }
    };

    loadUserInfoFromStorage();
  }, [user, userInfo, setUserInfo]);

  // Scroll detection
  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
      setIsScrolled(scrollTop > 0);
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  const shouldShowShadow = isScrolled;
  const shadowStyle = shouldShowShadow
    ? "0 10px 15px -3px rgba(0, 0, 0, 0.10), 0 4px 6px -4px rgba(0, 0, 0, 0.10)"
    : "none";

  const handleHomeClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const isBookingPage = window.location.pathname.includes("/booking");

    if (isBookingPage && hasUnsavedChanges()) {
      e.preventDefault();
      e.currentTarget.blur();
      setPendingNavigation("home");
      setIsDialogOpen(true);
    }
  };

  const navigateBackOrHome = () => {
    if (window.history.length > 1) {
      navigate(-1);
      return;
    }
    navigate("/");
  };

  const handleBackClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const isBookingPage = window.location.pathname.includes("/booking");

    if (isBookingPage && hasUnsavedChanges()) {
      e.currentTarget.blur();
      setPendingNavigation("back");
      setIsDialogOpen(true);
      return;
    }

    navigateBackOrHome();
  };

  const handleCancelLeave = () => {
    setIsDialogOpen(false);
  };

  const handleConfirmLeave = () => {
    setIsDialogOpen(false);
    reset();
    if (pendingNavigation === "back") {
      navigateBackOrHome();
      return;
    }
    navigate("/");
  };

  return (
    <>
      <BaseAccountHeaderShell
      wrapperClassName="border-l-0 border-r-0 border-solid border-t-0"
      wrapperStyle={{
        boxShadow: shadowStyle,
        transition: "box-shadow 0.3s ease-in-out",
      }}
      dataName="HeaderApp"
      containerClassName="flex h-[63px] items-center justify-between gap-2 relative shrink-0 w-full px-[14px] sm:px-8 md:px-12 lg:px-[57.5px] xl:px-[80px] 2xl:px-[120px]"
    >
      {/* Left side: Logo + Back to home */}
      <div className="flex gap-[24px] items-center relative shrink-0">
        <Link to="/" onClick={handleHomeClick} className="cursor-pointer" aria-label="Go to home">
          <Logo hideWordmarkOnMobile={showMobilePetSwitcher} />
        </Link>
        {!user && (
          <Link
            to="/"
            onClick={handleBackClick}
            className="relative shrink-0 cursor-pointer hover:opacity-80 transition-opacity"
            data-name="Button tertiary"
          >
            <div className="bg-clip-padding border-0 border-transparent border-solid flex gap-[8px] items-center px-[12px] py-[4px] relative">
              <div className="flex gap-[10px] items-center justify-center relative shrink-0 size-[20px]" data-name="Icons">
                <div className="flex-none">
                  <div className="size-4 rotate-180">
                    <Icon name="button-arrow" className="block max-w-none size-full text-[#8b6357]" />
                  </div>
                </div>
              </div>
              <p className="font-comfortaa font-medium leading-[17.5px] relative shrink-0 text-[#8b6357] text-[12px]">
                Back to home
              </p>
            </div>
          </Link>
        )}
      </div>

      {/* Center (Mobile / Tablet only on /account/*): Global Active Pet Switcher */}
      {showMobilePetSwitcher && (
        <div className="flex lg:hidden items-center justify-center min-w-0">
          <GlobalPetSwitcher variant="header" />
        </div>
      )}

      {/* Right side: User info (only if logged in) */}
      {user && (
        <>
          <div className="flex items-center gap-2 sm:gap-[10.5px] lg:hidden shrink-0">
            <CreditsBadge />
            <NotificationsPopover scope="user" navigateTo="/account/notifications" />
          </div>
          <div className="hidden lg:flex items-center gap-[10.5px]">
            <CreditsBadge />
            <AccountDropdown
              userInfo={userInfo ?? undefined}
              fallbackName={user.name || user.email.split("@")[0]}
            />
            <NotificationsPopover scope="user" navigateTo="/account/notifications" />
          </div>
        </>
      )}
      </BaseAccountHeaderShell>

      <AlertDialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <AlertDialogContent className="bg-white rounded-[20px] border border-[rgba(0,0,0,0.2)] p-0 shadow-[0px_4px_4px_0px_rgba(0,0,0,0.25)] max-w-[90%] sm:max-w-[700px]">
          <div className="flex flex-col gap-[32px] items-start pb-[32px] pt-[12px] w-full">
            <AlertDialogHeader className="px-[12px] w-full">
              <AlertDialogTitle className="font-comfortaa font-normal text-[14px] text-[#4C4C4C] text-center">
                Leave the page without saving
              </AlertDialogTitle>
              <div className="bg-[rgba(0,0,0,0.1)] h-px w-full mt-[8px]" />
            </AlertDialogHeader>
            <div className="px-[24px] w-full">
              <AlertDialogDescription asChild>
                <div className="font-comfortaa font-normal text-[#000000] leading-[22.75px] text-center">
                  <p className="text-[14px]">
                    You have entered information in this form. If you leave this page, your changes will be lost.
                  </p>
                  <p className="font-comfortaa font-semibold text-[16px] leading-[28px]">
                    Are you sure you want to continue?
                  </p>
                </div>
              </AlertDialogDescription>
            </div>
            <AlertDialogFooter className="px-[24px] pt-0 flex flex-row items-center justify-center gap-[24px] w-full">
              <BrownOutlineButton
                size="medium"
                onClick={handleCancelLeave}
                className="w-[120px]"
              >
                Cancel
              </BrownOutlineButton>
              <OrangeButton
                variant="primary"
                size="medium"
                onClick={handleConfirmLeave}
                className="w-[120px]"
              >
                Leave
              </OrangeButton>
            </AlertDialogFooter>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
function CreditsBadge() {
  const navigate = useNavigate();
  const cashCoupons = useAccountStore((state) => state.cashCoupons);
  const fetchCashCoupons = useAccountStore((state) => state.fetchCashCoupons);
  const hasFetchedRef = useRef(false);

  useEffect(() => {
    if (hasFetchedRef.current) return;
    hasFetchedRef.current = true;
    fetchCashCoupons().catch((error) => {
      console.error("Failed to load cash credits for header:", error);
    });
  }, [fetchCashCoupons]);

  const credits = cashCoupons.reduce((total, coupon) => {
    if (coupon.expires_at && new Date(coupon.expires_at).getTime() < Date.now()) {
      return total;
    }

    const amount = typeof coupon.amount === "number" ? coupon.amount : parseFloat(coupon.amount || "0");
    if (!Number.isFinite(amount)) return total;

    const totalCount = coupon.count ?? 1;
    const statusLower = coupon.status?.toLowerCase() ?? "";
    const activeCount = coupon.active_count ?? (statusLower === "active" ? totalCount : 0);

    if (activeCount <= 0) return total;
    return total + amount * activeCount;
  }, 0);

  return (
    <div
      className="bg-[#de6a07] h-[24px] relative rounded-[12px] shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
      data-name="Badge"
      onClick={() => navigate("/account/dashboard#my-credit")}
      role="button"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          navigate("/account/dashboard#my-credit");
        }
      }}
    >
      <div className="bg-clip-padding border-0 border-transparent border-solid flex gap-[4px] h-[24px] items-center justify-center overflow-clip px-2.5 sm:px-[16px] py-[4px] relative rounded-[inherit]">
        <p className="font-comfortaa font-bold leading-[14px] relative shrink-0 text-[10px] text-white whitespace-nowrap">
          <span>Credits </span>
          {`$${credits.toFixed(2)}`}
        </p>
      </div>
    </div>
  );
}
