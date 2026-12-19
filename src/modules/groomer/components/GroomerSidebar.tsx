import { useLogout } from "@/hooks/useLogout";
import BaseAccountSidebar, { type SidebarNavItem } from "@/components/layout/BaseAccountSidebar";

const mainNavItems: SidebarNavItem[] = [
  { id: "dashboard", label: "Dashboard", path: "/groomer/dashboard", iconName: "logo" },
  { id: "my-work", label: "My work", path: "/groomer/my-work", iconName: "clock" },
  { id: "earnings", label: "Earnings", path: "/groomer/earnings", iconName: "earning" },
  { id: "promotions", label: "Promotions", path: "/groomer/promotions", iconName: "gift" },
  { id: "my-account", label: "My Account", path: "/groomer/account", iconName: "account-3" },
];

interface GroomerSidebarProps {
  className?: string;
}

export default function GroomerSidebar({ className }: GroomerSidebarProps) {
  const { handleLogout } = useLogout();

  const activeMatcher = (locationPath: string, itemPath: string) => {
    if (itemPath === "/groomer/dashboard" && /^\/groomer\/bookings\/[^/]+\/health-details$/.test(locationPath)) {
      return true;
    }

    return locationPath === itemPath || locationPath.startsWith(itemPath + "/");
  };

  const auxiliaryLinks: SidebarNavItem[] = [
    { id: "how-it-works", label: "How It Works", path: "/how-it-works", iconName: "help-circle" },
    { id: "logout", label: "Logout", path: "#", iconName: "logout", variant: "danger", onClick: handleLogout },
  ];

  return (
    <BaseAccountSidebar
      className={className}
      mainNavItems={mainNavItems}
      auxiliaryLinks={auxiliaryLinks}
      activeMatcher={activeMatcher}
      footerGapClassName="mt-0"
    />
  );
}
