import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Icon } from "@/components/common/Icon";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useLogout } from "@/hooks/useLogout";
import type { MeOut } from "@/lib/api";
import { getIdentitySwitchConfig, shouldNavigateIdentitySwitch, type IdentityMode } from "@/components/account/identitySwitchConfig";

const customerWorkspaceGroups: Array<{
  title: string;
  items: Array<{ label: string; path: string; accent?: "service" }>;
}> = [
  {
    title: "Care & Services",
    items: [
      { label: "Care History", path: "/account/reports" },
      { label: "Book Grooming →", path: "/booking", accent: "service" },
    ],
  },
  {
    title: "Supplies & Perks",
    items: [
      { label: "Care Supplies", path: "/account/supplies" },
      { label: "Local Offers", path: "/account/offers" },
      { label: "Rewards", path: "/account/rewards" },
    ],
  },
  {
    title: "Account & Help",
    items: [
      { label: "Pet Profiles", path: "/account/pets" },
      { label: "Account & Settings", path: "/account/profile" },
      { label: "How It Works", path: "/how-it-works" },
      { label: "Partner workspace", path: "/partner/workspace" },
    ],
  },
];

export default function AccountDropdown({
  userInfo,
  fallbackName,
  mode = "customer",
  trigger,
  showDashboard = true,
  showUserSummary = false,
  showNotifications = false,
  showCustomerWorkspaceLinks = false,
  contentAlign = "end",
  contentSide,
  contentSideOffset,
}: {
  userInfo?: MeOut | null;
  fallbackName?: string;
  mode?: IdentityMode;
  trigger?: ReactNode;
  showDashboard?: boolean;
  showUserSummary?: boolean;
  showNotifications?: boolean;
  showCustomerWorkspaceLinks?: boolean;
  contentAlign?: "start" | "center" | "end";
  contentSide?: "top" | "right" | "bottom" | "left";
  contentSideOffset?: number;
}) {
  const userName = userInfo
    ? (userInfo.first_name || userInfo.email.split("@")[0] || "User")
    : (fallbackName || "User");
  const navigate = useNavigate();
  const location = useLocation();
  const { handleLogout } = useLogout();
  const isCustomerMode = mode === "customer";
  const isDashboardActive = isCustomerMode
    ? location.pathname.startsWith("/account/dashboard")
    : location.pathname.startsWith("/groomer/dashboard");
  const notificationsPath = isCustomerMode ? "/account/notifications" : "/groomer/notifications";
  const isNotificationsActive = location.pathname.startsWith(notificationsPath);
  const isGroomerSwitchVisible = Boolean(userInfo?.is_groomer);
  const { switchId, switchLabel, switchAriaLabel, switchChecked, dashboardPath, targetPath } = getIdentitySwitchConfig({
    mode,
    header: true,
  });
  const triggerAvatarClassName = isCustomerMode ? "bg-[#8b6357]" : "bg-[#633479]";
  const triggerTextClassName = isCustomerMode ? "text-[#8b6357]" : "text-[#633479]";
  const contentClassName = isCustomerMode
    ? "min-w-[200px] z-[70]"
    : "min-w-[176px] border-[#633479]/15 bg-[#FCFAFF] z-[70]";
  const mobileWorkspaceMenuClassName = showCustomerWorkspaceLinks
    ? "max-h-[calc(100dvh-120px)] overflow-y-auto"
    : "";
  const switchLabelClassName = isCustomerMode ? "text-[#8b6357]" : "text-[#633479]";
  const separatorClassName = isCustomerMode ? "bg-[#8b6357]/10" : "bg-[#633479]/12";
  const itemBaseClassName = isCustomerMode
    ? "text-[#8b6357] hover:text-[#6f4e44] hover:bg-[#8b6357]/5"
    : "text-[#633479] hover:text-[#4F2960] hover:bg-[#633479]/6";
  const activeItemClassName = isCustomerMode ? "bg-[#F1F6EB] text-[#587538] font-medium" : "bg-[#633479]/10 text-[#4F2960]";
  const switchClassName = isCustomerMode
    ? "cursor-pointer"
    : "cursor-pointer data-[state=checked]:border-[#633479] data-[state=checked]:bg-[#633479]";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {trigger ?? (
          <div className="relative shrink-0 cursor-pointer hover:opacity-80 transition-opacity" data-name="Button tertiary">
            <div className="bg-clip-padding border-0 border-transparent border-solid flex gap-[8px] items-center px-[12px] py-[4px] relative">
              <div className={`${triggerAvatarClassName} relative rounded-[100px] shrink-0 size-[20px] flex items-center justify-center`} data-name="Icons/Avatar/Brown/Default/Rempli">
                <Icon name="user" aria-label="User" className="block size-full text-white" />
                {userInfo?.is_member && (
                  <span className="absolute -right-[4px] -top-[4px] z-10 inline-flex h-[12px] w-[12px] items-center justify-center rounded-full border border-white bg-[#DCFCE7] text-[8px] font-comfortaa font-bold leading-none text-[#008236] pointer-events-none">
                    M
                  </span>
                )}
              </div>
              <p className={`font-comfortaa font-medium leading-[17.5px] relative shrink-0 text-[12px] ${triggerTextClassName}`}>
                {userName}
              </p>
            </div>
          </div>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={contentAlign}
        side={contentSide}
        sideOffset={contentSideOffset}
        className={`${contentClassName} ${mobileWorkspaceMenuClassName}`}
      >
        {showUserSummary ? (
          <>
            <DropdownMenuItem
              onClick={() => navigate(isCustomerMode ? "/account/profile" : "/groomer/account")}
              className="flex items-center gap-3 px-2 py-2.5 cursor-pointer"
            >
              <div className={`${triggerAvatarClassName} relative rounded-[100px] shrink-0 size-8 flex items-center justify-center`}>
                <Icon name="user" aria-label="User" className="block size-full text-white" />
                {userInfo?.is_member && (
                  <span className="absolute -right-[3px] -top-[3px] z-10 inline-flex h-[12px] w-[12px] items-center justify-center rounded-full border border-white bg-[#DCFCE7] text-[8px] font-comfortaa font-bold leading-none text-[#008236] pointer-events-none">
                    M
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <p className={`truncate font-comfortaa text-[14px] font-medium ${triggerTextClassName}`}>
                  {userName}
                </p>
                <p className={`truncate font-comfortaa text-[12px] font-normal ${isCustomerMode ? "text-[#8b6357]/70" : "text-[#633479]/70"}`}>
                  {userInfo?.email || fallbackName || ""}
                </p>
              </div>
            </DropdownMenuItem>
            <DropdownMenuSeparator className={separatorClassName} />
          </>
        ) : null}
        {isGroomerSwitchVisible ? (
          <>
            <div className="flex items-center justify-between gap-3 px-2 py-2">
              <Label
                htmlFor={switchId}
                className={`font-comfortaa text-[14px] font-normal ${switchLabelClassName}`}
              >
                {switchLabel}
              </Label>
              <Switch
                id={switchId}
                checked={switchChecked}
                onCheckedChange={(checked) => {
                  if (!shouldNavigateIdentitySwitch(mode, checked)) return;
                  navigate(targetPath);
                }}
                className={switchClassName}
                aria-label={switchAriaLabel}
              />
            </div>
            <DropdownMenuSeparator className={separatorClassName} />
          </>
        ) : null}
        {showDashboard ? (
          <DropdownMenuItem
            onClick={() => navigate(dashboardPath)}
            className={`cursor-pointer ${itemBaseClassName} ${
              isDashboardActive ? activeItemClassName : ""
            }`}
          >
            <span className="font-comfortaa font-normal text-[14px]">
              Dashboard
            </span>
          </DropdownMenuItem>
        ) : null}
        {showNotifications ? (
          <DropdownMenuItem
            onClick={() => navigate(notificationsPath)}
            className={`cursor-pointer ${itemBaseClassName} ${
              isNotificationsActive ? activeItemClassName : ""
            }`}
          >
            <span className="font-comfortaa font-normal text-[14px]">
              Notifications
            </span>
          </DropdownMenuItem>
        ) : null}
        {showCustomerWorkspaceLinks && isCustomerMode ? (
          <>
            {customerWorkspaceGroups.map((group) => (
              <div key={group.title}>
                <DropdownMenuSeparator className={separatorClassName} />
                <div className="px-2 pt-1.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#9A857B]">
                  {group.title}
                </div>
                {group.items.map((item) => (
                  <DropdownMenuItem
                    key={item.path}
                    onClick={() => navigate(item.path)}
                    className={`cursor-pointer ${
                      item.accent === "service"
                        ? "text-[#DE6A07] hover:text-[#C75D05] hover:bg-[#FFF5EB] font-semibold"
                        : itemBaseClassName
                    } ${
                      location.pathname.startsWith(item.path) ? activeItemClassName : ""
                    }`}
                  >
                    <span className="font-comfortaa text-[13.5px]">{item.label}</span>
                  </DropdownMenuItem>
                ))}
              </div>
            ))}
            <DropdownMenuSeparator className={separatorClassName} />
          </>
        ) : null}
        <DropdownMenuItem
          onClick={handleLogout}
          className={`cursor-pointer text-[#DC2626] hover:text-[#B91C1C] hover:bg-[#FEE2E2]/60`}
        >
          <span className="font-comfortaa font-normal text-[14px]">
            Log out
          </span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
