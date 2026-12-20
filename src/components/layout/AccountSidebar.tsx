import type { CSSProperties } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  CalendarCheck,
  ClipboardList,
  Gift,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Package,
  Receipt,
  Sparkles,
  Tag,
  type LucideIcon,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { useAuthStore } from "@/components/auth/authStore";
import { useLogout } from "@/hooks/useLogout";
import { cn } from "@/components/ui/utils";
import { GlobalPetSwitcher } from "./GlobalPetSwitcher";

interface NavLinkItem {
  id: string;
  label: string;
  path: string;
  icon: LucideIcon;
  accent?: "care" | "service";
}

interface NavGroup {
  id: string;
  title: string;
  items: NavLinkItem[];
  cta?: {
    label: string;
    path: string;
  };
}

const navGroups: NavGroup[] = [
  {
    id: "care",
    title: "Care",
    items: [
      { id: "companion", label: "Pet Companion", path: "/account/companion", icon: Sparkles, accent: "care" },
      { id: "dashboard", label: "Overview", path: "/account/dashboard", icon: LayoutDashboard, accent: "care" },
      { id: "reports", label: "Care History", path: "/account/reports", icon: ClipboardList, accent: "care" },
    ],
  },
  {
    id: "services",
    title: "Services",
    items: [
      { id: "bookings", label: "Grooming Bookings", path: "/account/orders", icon: CalendarCheck, accent: "service" },
    ],
    cta: {
      label: "Book Grooming",
      path: "/booking",
    },
  },
  {
    id: "spending",
    title: "Spending & Perks",
    items: [
      { id: "expenses", label: "Pet Spending", path: "/account/expenses", icon: Receipt, accent: "care" },
      { id: "supplies", label: "Care Supplies", path: "/account/supplies", icon: Package, accent: "care" },
      { id: "offers", label: "Local Offers", path: "/account/offers", icon: Tag, accent: "care" },
      { id: "rewards", label: "Rewards", path: "/account/rewards", icon: Gift, accent: "care" },
    ],
  },
];

function isRouteActive(locationPath: string, itemPath: string): boolean {
  if (itemPath === "/account/pets" && locationPath.startsWith("/account/pets")) return true;
  if (itemPath === "/account/orders" && (locationPath.startsWith("/account/orders") || locationPath.startsWith("/account/bookings"))) {
    return true;
  }
  return locationPath === itemPath || locationPath.startsWith(`${itemPath}/`);
}

interface AccountSidebarProps {
  className?: string;
}

export function AccountSidebar({ className }: AccountSidebarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { handleLogout } = useLogout();
  const userInfo = useAuthStore((state) => state.userInfo);
  const user = useAuthStore((state) => state.user);

  const displayName = userInfo
    ? (userInfo.first_name || userInfo.email.split("@")[0] || "My Account")
    : (user?.name || user?.email?.split("@")[0] || "My Account");
  const avatarLetter = displayName.trim().charAt(0).toUpperCase() || "U";
  const isProfileActive =
    isRouteActive(location.pathname, "/account/profile") ||
    isRouteActive(location.pathname, "/account/pets");
  const isHowItWorksActive = isRouteActive(location.pathname, "/how-it-works");

  return (
    <Sidebar
      side="left"
      variant="sidebar"
      collapsible="none"
      className={cn(
        "bg-white h-fit sticky top-6 p-4 rounded-2xl border border-[#DECFC7]/80 shadow-[0_2px_10px_rgba(53,45,42,0.05)] care-sidebar-theme",
        className,
      )}
      style={{ "--sidebar-width": "276px" } as CSSProperties}
    >
      <SidebarContent className="flex flex-col gap-5 overflow-x-hidden">
        {/* Global Active Pet Context Switcher */}
        <GlobalPetSwitcher variant="sidebar" />

        {navGroups.map((group, groupIndex) => (
          <div
            key={group.id}
            className={cn(groupIndex > 0 && "pt-4 border-t border-[#F1E8E2]")}
          >
            <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#9A857B]">
              {group.title}
            </p>
            <SidebarMenu className="gap-0.5">
              {group.items.map((item) => {
                const active = isRouteActive(location.pathname, item.path);
                const ItemIcon = item.icon;
                const isService = item.accent === "service";

                return (
                  <SidebarMenuItem key={item.id}>
                    <SidebarMenuButton
                      asChild
                      isActive={active}
                      className={cn(
                        "font-comfortaa font-medium text-[13.5px] text-[#7D5B50] rounded-xl h-auto min-h-[38px] py-2 px-3 transition-colors duration-150",
                        isService
                          ? "data-[active=true]:text-[#DE6A07] data-[active=true]:bg-[#FFF5EB] data-[active=true]:font-semibold hover:bg-[#FFF5EB]/70 hover:text-[#DE6A07]"
                          : "data-[active=true]:text-[#587538] data-[active=true]:bg-[#F1F6EB] data-[active=true]:font-semibold hover:bg-[#F1F6EB]/70 hover:text-[#587538]",
                      )}
                    >
                      <Link
                        to={item.path}
                        aria-label={item.label}
                        aria-current={active ? "page" : undefined}
                        className="flex items-center gap-3 w-full group"
                      >
                        <ItemIcon
                          className={cn(
                            "size-[18px] shrink-0 transition-colors",
                            active
                              ? isService
                                ? "text-[#DE6A07]"
                                : "text-[#587538]"
                              : isService
                                ? "text-[#8B6357] group-hover:text-[#DE6A07]"
                                : "text-[#8B6357] group-hover:text-[#587538]",
                          )}
                          aria-hidden="true"
                        />
                        <span className="flex-1 truncate">{item.label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>

            {group.cta && (
              <button
                type="button"
                onClick={() => navigate(group.cta!.path)}
                className="mt-2.5 w-full h-10 px-4 rounded-full bg-[#DE6A07] hover:bg-[#C75D05] text-white font-comfortaa font-semibold text-xs inline-flex items-center justify-center gap-1.5 shadow-[0_6px_14px_-6px_rgba(222,106,7,0.45)] transition-all cursor-pointer"
              >
                <span>{group.cta.label}</span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        ))}
      </SidebarContent>

      {/* Bottom Help + Account Footer (Replaces red Logout row & dead Download App card) */}
      <SidebarFooter className="mt-5 pt-3.5 px-0 pb-0 border-t border-[#F1E8E2] flex flex-col gap-2.5">
        <Link
          to="/how-it-works"
          aria-current={isHowItWorksActive ? "page" : undefined}
          className={cn(
            "flex items-center gap-2.5 px-3 py-2 rounded-xl font-comfortaa text-xs font-medium transition-colors",
            isHowItWorksActive
              ? "bg-[#F1F6EB] text-[#587538] font-semibold"
              : "text-[#8B7A6B] hover:bg-[#FAF7F4] hover:text-[#352D2A]",
          )}
        >
          <HelpCircle className="size-4 shrink-0" aria-hidden="true" />
          <span>How It Works</span>
        </Link>

        <div
          className={cn(
            "flex items-center gap-2 p-1.5 rounded-2xl border transition-colors",
            isProfileActive
              ? "bg-[#F1F6EB] border-[#D4E2C3]"
              : "bg-[#FAF7F4] border-[#ECE1DA] hover:border-[#DECFC7]",
          )}
        >
          <Link
            to="/account/profile"
            aria-current={isProfileActive ? "page" : undefined}
            className="flex items-center gap-2.5 flex-1 min-w-0 px-1.5 py-1 rounded-xl"
          >
            <span className="size-8 rounded-full bg-[#8B6357] text-white font-comfortaa font-bold text-xs flex items-center justify-center shrink-0">
              {avatarLetter}
            </span>
            <div className="min-w-0 flex-1">
              <div className="font-comfortaa text-xs font-bold text-[#352D2A] truncate">{displayName}</div>
              <div className="text-[11px] text-[#8B6357] truncate">Account &amp; Pets</div>
            </div>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            title="Log out"
            aria-label="Log out"
            className="size-8 rounded-xl text-[#8B6357] hover:text-[#DC2626] hover:bg-[#FEE2E2] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <LogOut className="size-4" aria-hidden="true" />
          </button>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
