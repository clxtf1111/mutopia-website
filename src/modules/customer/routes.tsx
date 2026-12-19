import Dashboard from "@/pages/account/Dashboard";
import BookingDetail from "@/pages/account/BookingDetail";
import AddPet from "@/pages/account/AddPet";
import MyPets from "@/pages/account/MyPets";
import MemorializedPets from "@/pages/account/MemorializedPets";
import Notifications from "@/pages/account/Notifications";
import MyAccount from "@/pages/account/MyAccount";
import Companion from "@/pages/account/Companion";
import Rewards from "@/pages/account/Rewards";
import LocalOffers from "@/pages/account/LocalOffers";
import Orders from "@/pages/account/Orders";
import CareReports from "@/pages/account/CareReports";
import PetExpenses from "@/pages/account/PetExpenses";
import PetSupplies from "@/pages/account/PetSupplies";

export const customerAccountRoutes = [
  {
    path: "dashboard",
    element: <Dashboard />,
  },
  {
    path: "companion",
    element: <Companion />,
  },
  {
    path: "orders",
    element: <Orders />,
  },
  {
    path: "reports",
    element: <CareReports />,
  },
  {
    path: "expenses",
    element: <PetExpenses />,
  },
  {
    path: "supplies",
    element: <PetSupplies />,
  },
  {
    path: "rewards",
    element: <Rewards />,
  },
  {
    path: "offers",
    element: <LocalOffers />,
  },
  {
    path: "bookings/:bookingId",
    element: <BookingDetail />,
  },
  {
    path: "pets",
    element: <MyPets />,
  },
  {
    path: "pets/memorialized",
    element: <MemorializedPets />,
  },
  {
    path: "pets/new",
    element: <AddPet />,
  },
  {
    path: "notifications",
    element: <Notifications />,
  },
  {
    path: "profile",
    element: <MyAccount />,
  },
];
