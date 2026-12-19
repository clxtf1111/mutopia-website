import { createBrowserRouter, Navigate } from "react-router-dom";
import Layout from "@/components/layout/Layout";
import AccountLayout from "@/components/layout/AccountLayout";
import PetHome from "@/components/landing/PetHome";
import Home from "@/pages/Home";
import Booking from "@/pages/Booking";
import BookingHealthInfo from "@/pages/account/BookingHealthInfo";
import HowItWorks from "@/pages/HowItWorks";
import PaymentSuccess from "@/pages/PaymentSuccess";
import PaymentFail from "@/pages/PaymentFail";
import Companion from "@/pages/account/Companion";
import PetCompanionPreview from "@/pages/account/PetCompanionPreview";
import CareHistoryPreview from "@/pages/account/CareHistoryPreview";
import LocalOffers from "@/pages/account/LocalOffers";
import StoreQR from "@/pages/StoreQR";
import StoreCheckIn from "@/pages/StoreCheckIn";
import StoreVisitInspection from "@/pages/StoreVisitInspection";
import StoreVisitComplete from "@/pages/StoreVisitComplete";
import GroomerPhotoHealthInspectionPage from "@/modules/groomer/pages/GroomerPhotoHealthInspectionPage";
import { customerAccountRoutes } from "@/modules/customer/routes";
import { groomerRoutes } from "@/modules/groomer/routes";
import PartnerWorkspacePreview from "@/modules/partner/PartnerWorkspacePreview";
import PartnerTypeSelectionPreview from "@/modules/partner/PartnerTypeSelectionPreview";
import PartnerOnboardingPreview from "@/modules/partner/PartnerOnboardingPreview";
import PartnerWorkspace from "@/modules/partner/PartnerWorkspace";
import PartnerSetup from "@/modules/partner/PartnerSetup";
import { isPreviewEnvironment } from "@/lib/previewEnvironment";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <Layout />,
    children: [
      {
        index: true,
        element: <PetHome />,
      },
      {
        path: "grooming",
        element: <Home />,
      },
      {
        path: "partner/preview",
        element: isPreviewEnvironment ? <PartnerWorkspacePreview /> : <Navigate to="/partner/join" replace />,
      },
      {
        path: "partner/join",
        element: <PartnerTypeSelectionPreview />,
      },
      {
        path: "partner/setup",
        element: <PartnerSetup />,
      },
      {
        path: "partner/workspace",
        element: <PartnerWorkspace />,
      },
      {
        path: "partner/onboarding-preview",
        element: isPreviewEnvironment ? <PartnerOnboardingPreview /> : <Navigate to="/partner/join" replace />,
      },
      {
        path: "preview/pet-companion",
        element: isPreviewEnvironment ? <PetCompanionPreview /> : <Navigate to="/" replace />,
      },
      {
        path: "preview/medical-visit",
        element: isPreviewEnvironment ? <Companion previewMode initialScenario="medical" /> : <Navigate to="/" replace />,
      },
      {
        path: "preview/care-history",
        element: isPreviewEnvironment ? <CareHistoryPreview /> : <Navigate to="/" replace />,
      },
      {
        path: "preview/local-offers",
        element: isPreviewEnvironment ? <LocalOffers previewMode /> : <Navigate to="/" replace />,
      },
      {
        path: "booking",
        element: <Booking />,
      },
      {
        path: "health-form/:bookingId",
        element: <BookingHealthInfo />,
      },
      {
        path: "care-passport/:petId",
        element: <BookingHealthInfo />,
      },
      {
        path: "how-it-works",
        element: <HowItWorks />,
      },
      {
        path: "grooming/store-qr",
        element: <StoreQR />,
      },
      {
        path: "grooming/check-in",
        element: <StoreCheckIn />,
      },
      {
        path: "grooming/check-in/inspection",
        element: <StoreVisitInspection />,
      },
      {
        path: "preview/salon-handoff",
        element: isPreviewEnvironment ? <StoreVisitInspection previewMode /> : <Navigate to="/partner/preview" replace />,
      },
      {
        path: "grooming/check-in/complete",
        element: <StoreVisitComplete />,
      },
      {
        path: "grooming/check-in/:bookingId/inspection",
        element: <GroomerPhotoHealthInspectionPage />,
      },
      {
        path: "/success",
        element: <PaymentSuccess />,
      },
      {
        path: "/fail",
        element: <PaymentFail />,
      },
    ],
  },
  {
    path: "/account",
    element: <AccountLayout />,
    children: [
      {
        index: true,
        element: <Navigate to={window.matchMedia("(max-width: 639px)").matches ? "/account/companion" : "/account/dashboard"} replace />,
      },
      ...customerAccountRoutes,
    ],
  },
  ...groomerRoutes,
]);
