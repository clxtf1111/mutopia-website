import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, PawPrint, Plus } from "lucide-react";
import { useAccountStore } from "@/components/account/accountStore";
import { useAuthStore } from "@/components/auth/authStore";
import { buildImageUrl, getCurrentUser } from "@/lib/api";
import PageHeader from "@/components/account/PageHeader";
import PersonalInfoCard from "@/components/account/PersonalInfoCard";
import AddressesCard from "@/components/account/AddressesCard";
import PaymentMethodCard from "@/components/account/PaymentMethodCard";
import ShareAndEarnCard from "@/components/account/ShareAndEarnCard";
import MembershipCard from "@/components/account/MembershipCard";
import AccountContentContainer from "@/components/layout/AccountContentContainer";

export default function MyAccount() {
  const { pets, isLoadingPets, fetchPets, fetchAddresses, fetchMembershipPlans } = useAccountStore();
  const { userInfo, setUserInfo } = useAuthStore();
  const hasFetchedRef = useRef(false);

  // 组件挂载时加载数据（只执行一次）
  useEffect(() => {
    // 防止重复请求（包括 React.StrictMode 的双重执行）
    if (hasFetchedRef.current) return;
    
    hasFetchedRef.current = true;

    // 如果 userInfo 不存在或缺少 is_member，先获取用户信息
    if (!userInfo || userInfo.is_member === undefined) {
      getCurrentUser()
        .then((info) => {
          setUserInfo(info);
        })
        .catch((error) => {
          console.error("Failed to load user info:", error);
        });
    }

    // 加载宠物、地址和会员套餐数据
    fetchPets();
    fetchAddresses();
    fetchMembershipPlans();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // 空依赖数组，只在组件挂载时执行一次

  return (
    <div className="flex min-h-full w-full flex-col">
      <AccountContentContainer className="flex-1 px-5 pb-5 sm:px-6 sm:pb-8">
        {/* Page Header */}
        <PageHeader />

        {/* Pet Profiles Card (Promoted into My Account alongside Global Top Pet Switcher) */}
        <section
          aria-labelledby="account-pet-profiles-title"
          className="mb-5 sm:mb-6 rounded-2xl border border-[#DECFC7]/90 bg-white p-5 sm:p-6 shadow-[0_2px_10px_rgba(53,45,42,0.04)]"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <h2
                id="account-pet-profiles-title"
                className="font-comfortaa text-base sm:text-lg font-bold text-[#352D2A]"
              >
                Pet Profiles
              </h2>
              <p className="text-xs sm:text-sm text-[#7B665D] mt-0.5">
                Manage your pets’ profiles, breed details, and grooming notes.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link
                to="/account/pets"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#DECFC7] hover:border-[#8B6357] text-xs font-comfortaa font-semibold text-[#8B6357] hover:text-[#352D2A] transition-colors"
              >
                <span>Manage all</span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
              <Link
                to="/account/pets/new"
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#587538] hover:bg-[#47602C] text-white text-xs font-comfortaa font-semibold transition-colors"
              >
                <Plus className="size-3.5" aria-hidden="true" />
                <span>Add Pet</span>
              </Link>
            </div>
          </div>

          {isLoadingPets && pets.length === 0 ? (
            <div className="rounded-xl bg-[#FAF7F4] px-4 py-3 text-xs text-[#7B665D]">
              Loading pet profiles…
            </div>
          ) : pets.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {pets.map((pet) => {
                const photo = pet.primary_photo || pet.photos?.[0];
                const subtitle = [pet.breed, pet.pet_type].filter(Boolean).join(" · ") || "Pet profile";
                return (
                  <Link
                    key={pet.id}
                    to={`/account/pets?pet=${pet.id}&edit=1`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#EFE5DF] bg-[#FAF7F4] px-3.5 py-2.5 hover:border-[#94B46E] hover:bg-[#F1F6EB]/50 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="size-10 rounded-full overflow-hidden border border-[#D4E2C3] bg-white text-[#587538] flex items-center justify-center shrink-0">
                        {photo ? (
                          <img src={buildImageUrl(photo)} alt="" className="size-full object-cover" />
                        ) : (
                          <PawPrint className="size-4" aria-hidden="true" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="font-comfortaa text-sm font-bold text-[#352D2A] truncate">
                          {pet.name}
                        </div>
                        <div className="text-xs text-[#7B665D] truncate">{subtitle}</div>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-[#587538] shrink-0">Edit →</span>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[#D4E2C3] bg-[#F1F6EB]/50 px-4 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs sm:text-sm text-[#587538]">
                No pet profiles yet. Add your pet to personalize Companion, Care History, and bookings.
              </p>
              <Link
                to="/account/pets/new"
                className="inline-flex items-center justify-center gap-1 px-4 py-2 rounded-full bg-[#587538] text-white text-xs font-comfortaa font-semibold shrink-0"
              >
                <Plus className="size-3.5" aria-hidden="true" />
                <span>Add your first pet</span>
              </Link>
            </div>
          )}
        </section>

        {/* Personal Information Card */}
        <div className="mb-5 sm:mb-6">
          <PersonalInfoCard />
        </div>

        {/* Addresses Card */}
        <div className="mb-5 sm:mb-6">
          <AddressesCard />
        </div>

        {/* Payment Method Card */}
        <PaymentMethodCard />

        {/* Bottom Cards Section - Share & Earn and Membership */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 sm:gap-6">
          <ShareAndEarnCard />
          <MembershipCard />
        </div>
      </AccountContentContainer>
    </div>
  );
}
