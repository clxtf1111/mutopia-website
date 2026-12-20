import { useLocation, useNavigate } from "react-router-dom";
import {
  CalendarCheck,
  LayoutDashboard,
  MoreHorizontal,
  Receipt,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { useAuthStore } from "@/components/auth/authStore";
import { Icon, type IconName } from "@/components/common/Icon";
import AccountDropdown from "@/components/layout/AccountDropdown";
import { cn } from "@/components/ui/utils";

interface NavItem {
  id: string;
  label: string;
  path: string;
  iconName?: IconName;
  lucideIcon?: LucideIcon;
}

type NavMode = "customer" | "groomer";

interface NavConfig {
  items: NavItem[];
  center: {
    path: string;
    iconName?: IconName;
    lucideIcon?: LucideIcon;
    ariaLabel: string;
    label?: string;
  };
}

const customerNavConfig: NavConfig = {
  items: [
    {
      id: "dashboard",
      label: "Overview",
      path: "/account/dashboard",
      lucideIcon: LayoutDashboard,
    },
    {
      id: "bookings",
      label: "Bookings",
      path: "/account/orders",
      lucideIcon: CalendarCheck,
    },
    {
      id: "spending",
      label: "Spending",
      path: "/account/expenses",
      lucideIcon: Receipt,
    },
    {
      id: "more",
      label: "Menu",
      path: "/account/reports",
      lucideIcon: MoreHorizontal,
    },
  ],
  center: {
    path: "/account/companion",
    lucideIcon: Sparkles,
    ariaLabel: "Pet Companion",
  },
};

const groomerNavConfig: NavConfig = {
  items: [
    {
      id: "my-work",
      label: "My work",
      path: "/groomer/my-work",
      iconName: "clock",
    },
    {
      id: "earnings",
      label: "Earnings",
      path: "/groomer/earnings",
      iconName: "earning",
    },
    {
      id: "account",
      label: "Account",
      path: "/groomer/account",
      iconName: "account-2",
    },
    {
      id: "more",
      label: "Menu",
      path: "/groomer/menu",
      iconName: "more",
    },
  ],
  center: {
    path: "/groomer/dashboard",
    iconName: "logo-mark",
    ariaLabel: "Dashboard",
  },
};

const customerMenuRoutes = [
  "/account/reports",
  "/account/supplies",
  "/account/offers",
  "/account/rewards",
  "/account/pets",
  "/account/notifications",
  "/account/profile",
  "/how-it-works",
];

const isActiveRoute = (
  pathname: string,
  path: string,
  mode: NavMode,
  from?: string | null
): boolean => {
  if (mode === "customer") {
    if (pathname.startsWith("/account/pets/new") && from === "dashboard") {
      return path === "/account/dashboard";
    }
    if (pathname.startsWith("/account/bookings") || pathname.startsWith("/account/orders")) {
      return path === "/account/orders";
    }
    if (path === "/account/reports") {
      return customerMenuRoutes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
    }
    if (path === "/account" || path === "/account/") {
      return pathname === "/account" || pathname === "/account/";
    }
  }
  if (mode === "groomer" && path === "/groomer/menu") {
    return pathname === "/groomer/menu" || pathname === "/groomer/notifications";
  }
  return pathname === path || pathname.startsWith(path + "/");
};

const getNavConfig = (pathname: string): { mode: NavMode; config: NavConfig } => {
  if (pathname.startsWith("/groomer")) {
    return { mode: "groomer", config: groomerNavConfig };
  }
  return { mode: "customer", config: customerNavConfig };
};

function renderItemIcon(item: NavItem, className: string) {
  if (item.lucideIcon) {
    const LucideGlyph = item.lucideIcon;
    return <LucideGlyph className={className} aria-hidden="true" />;
  }
  if (item.iconName) {
    return <Icon name={item.iconName} className={className} aria-hidden="true" />;
  }
  return null;
}

export default function AccountBottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const userInfo = useAuthStore((state) => state.userInfo);
  const from = (location.state as { from?: string } | null)?.from ?? null;
  const { mode, config } = getNavConfig(location.pathname);
  const items = config.items;
  const CenterLucideIcon = config.center.lucideIcon;
  const centerHasLabel = Boolean(config.center.label);

  return (
    <div className="account-bottom-nav fixed bottom-0 left-0 right-0 z-50 sm:hidden">
      <div className="relative h-[71px] w-full bg-white">
        <div aria-hidden="true" className="nav-bridge" />
        <div className="relative flex h-full items-start justify-between px-4 pt-[12px]">
          <div className="flex w-[calc(50%-40px)] items-start justify-around">
            {items.slice(0, 2).map((item) => {
              const active = isActiveRoute(location.pathname, item.path, mode, from);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.path)}
                  aria-label={item.label}
                  aria-current={active ? "page" : undefined}
                  className="nav-item relative h-[43px] min-w-[48px] transition-colors duration-200"
                >
                  {renderItemIcon(
                    item,
                    cn(
                      "nav-item-icon size-[22px] transition-colors duration-200",
                      active ? (mode === "customer" ? "text-[#587538]" : "text-[#E67E22]") : "text-[#9CA3AF]"
                    )
                  )}
                  <span
                    className={cn(
                      "nav-item-text whitespace-nowrap font-comfortaa text-[10px] leading-[15px] transition-colors duration-200",
                      active ? (mode === "customer" ? "font-bold text-[#587538]" : "font-bold text-[#E67E22]") : "font-normal text-[#9CA3AF]"
                    )}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="absolute left-1/2 top-[-9px] -translate-x-1/2">
            <button
              type="button"
              onClick={() => navigate(config.center.path)}
              aria-label={config.center.ariaLabel}
              aria-current={mode === "customer" && isActiveRoute(location.pathname, config.center.path, mode) ? "page" : undefined}
              className={cn("book-btn flex h-16 w-16 flex-col items-center justify-center rounded-full", mode === "customer" && "book-btn-companion")}
            >
              <div className={cn("book-inner", (!centerHasLabel || mode === "groomer") && "book-inner-centered")}>
                {CenterLucideIcon ? (
                  <CenterLucideIcon className="book-icon size-7 text-white" aria-hidden="true" />
                ) : config.center.iconName ? (
                  <Icon
                    name={config.center.iconName}
                    className={cn(
                      "book-icon",
                      mode === "groomer" ? "h-[28px] w-[27px] text-white" : "size-7 text-white"
                    )}
                    aria-hidden="true"
                  />
                ) : null}
                {config.center.label ? (
                  <span className="book-text font-comfortaa text-[10px] font-normal leading-[15px] text-white">
                    {config.center.label}
                  </span>
                ) : null}
              </div>
            </button>
          </div>

          <div className="flex w-[calc(50%-40px)] items-start justify-around">
            {items.slice(2).map((item) => {
              const active = isActiveRoute(location.pathname, item.path, mode, from);
              const isMenuDropdown = item.id === "more";

              if (isMenuDropdown) {
                return (
                  <AccountDropdown
                    key={item.id}
                    userInfo={userInfo ?? undefined}
                    fallbackName={user?.name || user?.email}
                    mode={mode}
                    showDashboard={false}
                    showUserSummary
                    showNotifications
                    showCustomerWorkspaceLinks={mode === "customer"}
                    contentAlign="end"
                    contentSide="top"
                    contentSideOffset={12}
                    trigger={
                      <button
                        type="button"
                        aria-current={active ? "page" : undefined}
                        aria-label={item.label}
                        className="nav-item relative h-[43px] min-w-[48px] transition-colors duration-200"
                      >
                        {renderItemIcon(
                          item,
                          cn(
                            "nav-item-icon size-[22px] transition-colors duration-200",
                            active ? (mode === "customer" ? "text-[#587538]" : "text-[#E67E22]") : "text-[#9CA3AF]"
                          )
                        )}
                        <span
                          className={cn(
                            "nav-item-text whitespace-nowrap font-comfortaa text-[10px] leading-[15px] transition-colors duration-200",
                            active ? (mode === "customer" ? "font-bold text-[#587538]" : "font-bold text-[#E67E22]") : "font-normal text-[#9CA3AF]"
                          )}
                        >
                          {item.label}
                        </span>
                      </button>
                    }
                  />
                );
              }

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.path)}
                  aria-label={item.label}
                  aria-current={active ? "page" : undefined}
                  className="nav-item relative h-[43px] min-w-[48px] transition-colors duration-200"
                >
                  {renderItemIcon(
                    item,
                    cn(
                      "nav-item-icon size-[22px] transition-colors duration-200",
                      active ? (mode === "customer" ? "text-[#587538]" : "text-[#E67E22]") : "text-[#9CA3AF]"
                    )
                  )}
                  <span
                    className={cn(
                      "nav-item-text whitespace-nowrap font-comfortaa text-[10px] leading-[15px] transition-colors duration-200",
                      active ? (mode === "customer" ? "font-bold text-[#587538]" : "font-bold text-[#E67E22]") : "font-normal text-[#9CA3AF]"
                    )}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <style>{`
        .account-bottom-nav .nav-bridge {
          position: absolute;
          top: -21px;
          left: 50%;
          width: 78px;
          height: 70px;
          transform: translateX(-50%);
          border-radius: 39px 39px 0 0;
          background: #ffffff;
        }
        .account-bottom-nav .nav-item-icon {
          position: absolute;
          top: 0;
          left: 50%;
          transform: translateX(-50%);
        }
        .account-bottom-nav .nav-item-text {
          position: absolute;
          top: 28px;
          left: 50%;
          transform: translateX(-50%);
        }
        .account-bottom-nav .book-btn {
          background: linear-gradient(180deg, #e67e22 0%, #f39c12 100%);
          box-shadow: 0 8px 20px rgba(230, 126, 34, 0.4);
          transition: transform 0.2s ease, box-shadow 0.2s ease;
        }
        .account-bottom-nav .book-inner {
          display: flex;
          height: 100%;
          width: 100%;
          flex-direction: column;
          align-items: center;
          padding-top: 12.5px;
        }
        .account-bottom-nav .book-inner-centered {
          justify-content: center;
          padding-top: 0;
        }
        .account-bottom-nav .book-icon {
          flex-shrink: 0;
        }
        .account-bottom-nav .book-text {
          margin-top: 0;
        }
        .account-bottom-nav .book-btn:active {
          transform: scale(0.97);
          box-shadow: 0 6px 14px rgba(230, 126, 34, 0.34);
        }
        .account-bottom-nav .book-btn-companion {
          background: linear-gradient(180deg, #587538 0%, #6D9144 100%);
          box-shadow: 0 8px 20px rgba(88, 117, 56, 0.36);
        }
        .account-bottom-nav .book-btn-companion:active {
          box-shadow: 0 6px 14px rgba(88, 117, 56, 0.28);
        }
      `}</style>
    </div>
  );
}
