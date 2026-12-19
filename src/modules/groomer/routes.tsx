import GroomerLayout from "@/modules/groomer/layout/GroomerLayout";
import GroomerRouteGuard from "@/modules/groomer/components/GroomerRouteGuard";
import GroomerDashboardPage from "@/modules/groomer/pages/GroomerDashboardPage";
import GroomerAccountPage from "@/modules/groomer/pages/GroomerAccountPage";
import GroomerMyWorkPage from "@/modules/groomer/pages/GroomerMyWorkPage";
import GroomerEarningsPage from "@/modules/groomer/pages/GroomerEarningsPage";
import GroomerTransactionsPage from "@/modules/groomer/pages/GroomerTransactionsPage";
import GroomerMenuPage from "@/modules/groomer/pages/GroomerMenuPage";
import GroomerPerformancePage from "@/modules/groomer/pages/GroomerPerformancePage";
import GroomerNotificationsPage from "@/modules/groomer/pages/GroomerNotificationsPage";
import GroomerHealthDetailsPage from "@/modules/groomer/pages/GroomerHealthDetailsPage";
import GroomerPhotoHealthInspectionPage from "@/modules/groomer/pages/GroomerPhotoHealthInspectionPage";
import GroomerPromotionsPage from "@/modules/groomer/pages/GroomerPromotionsPage";

export const groomerRoutes = [
  {
    path: "/groomer",
    element: <GroomerLayout />,
    children: [
      {
        element: <GroomerRouteGuard />,
        children: [
          {
            path: "dashboard",
            element: <GroomerDashboardPage />,
          },
          {
            path: "account",
            element: <GroomerAccountPage />,
          },
          {
            path: "account/performance",
            element: <GroomerPerformancePage />,
          },
          {
            path: "my-work",
            element: <GroomerMyWorkPage />,
          },
          {
            path: "earnings",
            element: <GroomerEarningsPage />,
          },
          {
            path: "earnings/transactions",
            element: <GroomerTransactionsPage />,
          },
          {
            path: "menu",
            element: <GroomerMenuPage />,
          },
          {
            path: "promotions",
            element: <GroomerPromotionsPage />,
          },
          {
            path: "notifications",
            element: <GroomerNotificationsPage />,
          },
          {
            path: "bookings/:bookingId/health-details",
            element: <GroomerHealthDetailsPage />,
          },
          {
            path: "bookings/:bookingId/photo-health-inspection",
            element: <GroomerPhotoHealthInspectionPage />,
          },
        ],
      },
    ],
  },
];
