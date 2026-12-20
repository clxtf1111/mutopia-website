import DashboardBookingCard from "@/components/account/dashboard/DashboardBookingCard";
import AccountContentContainer from "@/components/layout/AccountContentContainer";

export default function Orders() {
  return (
    <div className="flex min-h-full w-full flex-col">
      <AccountContentContainer className="flex-1 px-5 pb-8 sm:px-6 sm:pb-10">
        <div className="mb-5 sm:mb-7">
          <p className="mb-2 font-comfortaa text-xs font-bold uppercase tracking-[0.13em] text-[#B56A35]">
            Grooming services
          </p>
          <h1 className="font-['Comfortaa:Bold',sans-serif] text-2xl font-bold text-[#4A3C2A] sm:text-[30px]">
            Grooming Bookings
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#75685D]">
            Review upcoming grooming appointments and your completed service history.
          </p>
        </div>
        <DashboardBookingCard />
      </AccountContentContainer>
    </div>
  );
}
