import { useNavigate } from "react-router-dom";
import { useState, useEffect, useRef } from "react";
import { LoginModal } from "@/components/auth/LoginModal";
import AccountDropdown from "@/components/layout/AccountDropdown";
import { useAuthStore } from "@/components/auth/authStore";
import { getEncryptedItem } from "@/lib/encryption";
import { STORAGE_KEYS } from "@/lib/storageKeys";
import type { MeOut } from "@/lib/api";
import "./PetHome.css";

function Wave() {
  return (
    <svg className="wave" viewBox="0 0 1440 88" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0,54 C230,10 450,6 720,44 C990,82 1210,76 1440,24 L1440,0 L0,0 Z" />
    </svg>
  );
}

/** Redesigned Mutopia landing page.
 *  Styles are scoped under .pet-home (see PetHome.css) so they never leak
 *  into /grooming, /booking, or /account routes. */
export default function PetHome() {
  const navigate = useNavigate();
  const [loginOpen, setLoginOpen] = useState(false);
  const [loginDestination, setLoginDestination] = useState("/account/dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const heroRef = useRef<HTMLElement | null>(null);
  const userInfo = useAuthStore((state) => state.userInfo);
  const setUserInfo = useAuthStore((state) => state.setUserInfo);

  // Rehydrate userInfo from localStorage on mount (same logic as HeaderApp)
  useEffect(() => {
    if (userInfo) return;
    (async () => {
      try {
        const raw = await getEncryptedItem(STORAGE_KEYS.USER_INFO);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === "object" && parsed.email) {
            if (parsed.first_name !== undefined || !parsed.name) {
              setUserInfo(parsed as MeOut);
            } else {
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
      } catch {
        /* ignore */
      }
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Lightweight scroll-linked parallax for hero floating cards (desktop >= 768px)
  useEffect(() => {
    const heroEl = heroRef.current;
    if (!heroEl) return;

    const parallaxEls = Array.from(heroEl.querySelectorAll<HTMLElement>("[data-parallax]"));
    if (!parallaxEls.length) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const MAX_OFFSET = 28;
    let ticking = false;
    let rafId = 0;

    const updateParallax = () => {
      ticking = false;
      if (window.innerWidth < 768 || reducedMotion.matches) {
        parallaxEls.forEach((el) => {
          el.style.transform = "translate3d(0, 0, 0)";
        });
        return;
      }

      const heroRect = heroEl.getBoundingClientRect();
      const scrollProgress = -heroRect.top;

      parallaxEls.forEach((el) => {
        const speed = parseFloat(el.getAttribute("data-parallax") || "0") || 0;
        const rawOffset = scrollProgress * speed;
        const clampedOffset = Math.max(-MAX_OFFSET, Math.min(MAX_OFFSET, rawOffset));
        el.style.transform = `translate3d(0, ${clampedOffset.toFixed(2)}px, 0)`;
      });
    };

    const onScrollOrResize = () => {
      if (!ticking) {
        ticking = true;
        rafId = window.requestAnimationFrame(updateParallax);
      }
    };

    window.addEventListener("scroll", onScrollOrResize, { passive: true });
    window.addEventListener("resize", onScrollOrResize, { passive: true });
    updateParallax();

    return () => {
      window.removeEventListener("scroll", onScrollOrResize);
      window.removeEventListener("resize", onScrollOrResize);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  // isLoggedIn tracks store userInfo (reactive — no hydration delay)
  const isLoggedIn = !!(userInfo && userInfo.email) || (typeof window !== "undefined" && !!window.localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN));

  const startPetRecord = () => {
    if (isLoggedIn) {
      navigate("/account/companion");
      return;
    }
    setLoginDestination("/account/companion");
    setLoginOpen(true);
  };

  const handleBrandClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    if (isLoggedIn) {
      navigate("/account/dashboard");
    } else {
      if (window.location.hash) {
        window.history.replaceState(null, "", window.location.pathname);
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <div id="top" className="pet-home antialiased selection:bg-[#F1F6EB] selection:text-[#352D2A]" data-style-scope="20261214">
      {/* HEADER NAVIGATION */}
      <header className="sticky top-0 z-50 bg-[#FAF7F4]/95 backdrop-blur-md border-b border-[#DECFC7]/80">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          {/* Left: Mutopia Brand Logo */}
          <a
            href={isLoggedIn ? undefined : "#top"}
            onClick={handleBrandClick}
            className="flex items-center gap-2.5 group shrink-0 cursor-pointer"
          >
            <img
              src="/images/logo-2.png"
              alt="Mutopia logo"
              className="w-8 h-8 object-contain transition-transform duration-200 group-hover:scale-105"
            />
            <span className="font-bold text-xl tracking-tight text-[#8B6357]">
              Mutopia pet
            </span>
          </a>

          {/* Center: Nav Links */}
          <nav className="hidden lg:flex items-center gap-8 text-sm font-medium text-[#8B6357]" aria-label="Primary navigation">
            <a href="#record" className="hover:text-[#352D2A] transition-colors">
              Build Your Pet Record
            </a>
            <a href="#get" className="hover:text-[#352D2A] transition-colors">
              What You Get
            </a>
            <a href="#partners" className="hover:text-[#352D2A] transition-colors">
              For Partners
            </a>
          </nav>

          {/* Right: Log in/sign up & Mutopia grooming CTA aligned right, directly left of hamburger menu */}
          <div className="flex items-center gap-3 sm:gap-4 ml-auto lg:ml-0">
            <div className="hidden sm:flex items-center gap-4">
              {isLoggedIn ? (
                <AccountDropdown userInfo={userInfo} mode="customer" />
              ) : (
                <button
                  type="button"
                  id="nav-signin"
                  onClick={() => setLoginOpen(true)}
                  className="text-sm font-semibold text-[#8B6357] hover:text-[#352D2A] transition-colors cursor-pointer"
                >
                  Log in/sign up
                </button>
              )}
              <button
                type="button"
                id="nav-book-grooming"
                onClick={() => navigate("/grooming")}
                className="btn-grooming-orange px-3.5 py-2.5 rounded-full inline-flex items-center justify-center text-xs font-semibold"
              >
                Mutopia grooming
              </button>
            </div>

            {/* Mobile Menu Button */}
            <button
              type="button"
              id="mobile-menu-btn"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="lg:hidden inline-flex items-center justify-center p-2 rounded-xl text-[#8B6357] hover:bg-[#F5EFEA] hover:text-[#352D2A] transition-colors cursor-pointer"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <div id="mobile-menu" className="lg:hidden border-t border-[#DECFC7]/80 bg-[#FAF7F4] px-5 py-4 space-y-3">
            <div className="flex flex-col gap-2.5 text-sm font-medium text-[#8B6357]">
              <a
                href="#record"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1.5 hover:text-[#352D2A] transition-colors"
              >
                Build Your Pet Record
              </a>
              <a
                href="#get"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1.5 hover:text-[#352D2A] transition-colors"
              >
                What You Get
              </a>
              <a
                href="#partners"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1.5 hover:text-[#352D2A] transition-colors"
              >
                For Partners
              </a>
            </div>
            <div className="pt-3 border-t border-[#DECFC7]/60 flex flex-col sm:hidden gap-3">
              {isLoggedIn ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigate("/account/dashboard");
                  }}
                  className="btn-secondary w-full py-3 rounded-full text-sm font-semibold flex items-center justify-center"
                >
                  My Account
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setLoginOpen(true);
                  }}
                  className="btn-secondary w-full py-3 rounded-full text-sm font-semibold flex items-center justify-center"
                >
                  Log in/sign up
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate("/grooming");
                }}
                className="btn-grooming-orange w-full py-3 rounded-full text-sm font-semibold flex items-center justify-center"
              >
                Mutopia grooming
              </button>
            </div>
          </div>
        )}
      </header>

      <div>
        {/* SECTION 1: HERO */}
        <section ref={heroRef} className="hero-decorated relative overflow-hidden pt-12 pb-20 sm:pt-16 sm:pb-24 px-5 sm:px-6">
          <div className="relative max-w-6xl mx-auto grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Column: Hero Copy & Equal-Height CTAs */}
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F1F6EB] border border-[#D4E2C3] text-[#587538] text-[11px] font-bold tracking-widest uppercase">
                <span className="w-2 h-2 rounded-full bg-[#94B46E]" />
                <span>Personalized Pet Care</span>
              </div>

              <h1 className="hero-title text-3xl sm:text-4xl lg:text-[42px] font-bold leading-[1.22]">
                Personalized
                <br />
                Pet Companion
                <br />
                <span className="text-[#587538] text-2xl sm:text-3xl lg:text-[30px] font-semibold block mt-2">
                  Better Care. <span className="text-[#8B6357]">Smarter Spending.</span>
                </span>
              </h1>

              <p className="text-sm sm:text-[15px] font-normal text-[#8B6357] leading-relaxed max-w-lg">
                A companion that learns from your pet's everyday life and professional care records — then helps you
                make better care choices, find what fits, and spend more wisely.
              </p>

              {/* Dual Buttons: Principal Green + Secondary Orange */}
              <div className="pt-1 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3.5 w-full">
                <button
                  type="button"
                  id="hero-start-record"
                  onClick={startPetRecord}
                  className="btn-primary w-full sm:w-auto h-[52px] px-6 rounded-full font-semibold text-sm inline-flex items-center justify-center gap-2"
                >
                  <span>Start Your Pet Record</span>
                  <span className="text-[#D4E2C3]">→</span>
                </button>
                <button
                  type="button"
                  id="hero-book-grooming"
                  onClick={() => navigate("/booking")}
                  className="btn-secondary-orange w-full sm:w-auto h-[52px] px-6 rounded-full font-semibold text-sm inline-flex items-center justify-center gap-2"
                >
                  <span className="w-2 h-2 rounded-full bg-[#DE6A07]" />
                  <span>Book At-Your-Door Grooming</span>
                </button>
              </div>

              {/* Location Note */}
              <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[#587538]">
                <svg className="w-4 h-4 shrink-0 text-[#587538]" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={2.2} aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 10.5l3.5 3.5 7.5-8" />
                </svg>
                <span>Now in beta across Metro Vancouver</span>
              </div>
            </div>

            {/* Right Column: Bigger Dynamic Pop-Out Dog Portrait + 3 Parallax Floating Cards */}
            <div className="lg:col-span-6 flex justify-center">
              <div className="relative w-full max-w-[500px] flex flex-col items-center sm:block sm:h-[465px]">
                {/* Centered Dynamic Pop-Out Dog Stage */}
                <div className="relative flex justify-center sm:absolute sm:inset-x-0 sm:bottom-2">
                  <div className="dog-stage">
                    <div className="dog-circle-bg z-10 shadow-inner" />
                    <div className="dog-popout-mask z-20">
                      <img
                        src="/images/hero-dog.webp"
                        alt="A fluffy white dog wearing a floral collar"
                        className="h-[99%] w-auto max-w-none object-contain object-bottom translate-x-1.5 select-none pointer-events-none drop-shadow-[0_12px_20px_rgba(53,45,42,0.12)]"
                      />
                    </div>
                  </div>
                </div>

                {/* Floating Cards Container */}
                <div className="relative z-30 w-full mt-5 grid grid-cols-1 gap-3 sm:mt-0 sm:block sm:static">
                  {/* Top-Left Card */}
                  <div
                    data-parallax="-0.06"
                    className="relative z-30 bg-white border border-[#E3D5CE] hover:border-[#94B46E] rounded-2xl p-3.5 shadow-[0_10px_26px_-6px_rgba(53,45,42,0.08)] hover:shadow-[0_14px_30px_-6px_rgba(148,180,110,0.2)] transition-[border-color,box-shadow] duration-200 will-change-transform w-full sm:w-[214px] sm:absolute sm:top-3 sm:left-0"
                  >
                    <div className="flex items-start gap-2.5">
                      <span className="w-7 h-7 rounded-[8px] bg-[#94B46E]/[0.15] text-[#587538] flex items-center justify-center shrink-0 mt-0.5">
                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                          <path
                            d="M3 16.5L7.5 12L11 14.5L15.5 8L21 11.5V19C21 19.55 20.55 20 20 20H4C3.45 20 3 19.55 3 19V16.5Z"
                            fill="#587538"
                            fillOpacity="0.18"
                          />
                          <path
                            d="M3 14.5H6.2L8.4 9.5L11.6 16.5L14.8 7.5L17.2 12.5H21"
                            stroke="#587538"
                            strokeWidth={2}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[9px] font-bold uppercase tracking-wider text-[#587538] leading-tight">
                          This Week · Logged
                        </p>
                        <p className="font-brand font-bold text-xs text-[#352D2A] leading-snug mt-0.5">
                          Coat &amp; Energy Steady
                        </p>
                      </div>
                    </div>
                    <div className="flex items-end justify-between gap-2 mt-2.5 pl-9">
                      <div className="flex items-end gap-1.5 h-4">
                        <div className="w-3 h-2 bg-[#D4E2C3] rounded-t-xs" />
                        <div className="w-3 h-3 bg-[#B7CE9B] rounded-t-xs" />
                        <div className="w-3 h-2.5 bg-[#B7CE9B] rounded-t-xs" />
                        <div className="w-3 h-4 bg-[#94B46E] rounded-t-xs" />
                        <div className="w-3 h-3.5 bg-[#587538] rounded-t-xs" />
                      </div>
                      <span className="text-[10px] font-bold text-[#587538] leading-none">5/5d</span>
                    </div>
                  </div>

                  {/* Middle-Right Card */}
                  <div
                    data-parallax="0.07"
                    className="relative z-30 bg-white border border-[#E3D5CE] hover:border-[#94B46E] rounded-2xl p-3.5 shadow-[0_10px_26px_-6px_rgba(53,45,42,0.08)] hover:shadow-[0_14px_30px_-6px_rgba(148,180,110,0.2)] transition-[border-color,box-shadow] duration-200 will-change-transform w-full sm:w-[222px] sm:absolute sm:right-0 sm:top-[42%]"
                  >
                    <div className="flex items-start gap-2.5">
                      <span className="w-7 h-7 rounded-[8px] bg-[#DE6A07]/[0.12] text-[#DE6A07] flex items-center justify-center shrink-0 mt-0.5">
                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                          <path
                            d="M12 3L14.2 9.2L20.5 11.5L14.2 13.8L12 20L9.8 13.8L3.5 11.5L9.8 9.2L12 3Z"
                            fill="#DE6A07"
                            fillOpacity="0.18"
                            stroke="#DE6A07"
                            strokeWidth={1.8}
                            strokeLinejoin="round"
                          />
                          <path d="M18.5 4V7M17 5.5H20" stroke="#DE6A07" strokeWidth={1.7} strokeLinecap="round" />
                        </svg>
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[9px] font-bold uppercase tracking-wider text-[#DE6A07] leading-tight">
                          Personalised Match
                        </p>
                        <p className="font-brand font-bold text-xs text-[#352D2A] leading-snug mt-0.5">
                          De-shedding Tidy
                        </p>
                        <p className="text-[10px] font-normal text-[#8B6357] leading-tight mt-0.5">
                          Recommended · Due in 2 wks
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Bottom-Left Card */}
                  <div
                    data-parallax="-0.09"
                    className="relative z-30 bg-white border border-[#E3D5CE] hover:border-[#94B46E] rounded-2xl p-3.5 shadow-[0_10px_26px_-6px_rgba(53,45,42,0.08)] hover:shadow-[0_14px_30px_-6px_rgba(148,180,110,0.2)] transition-[border-color,box-shadow] duration-200 will-change-transform w-full sm:w-[248px] sm:absolute sm:bottom-2 sm:left-0"
                  >
                    <div className="flex items-start gap-2.5">
                      <span className="w-7 h-7 rounded-[8px] bg-[#8B6357]/[0.12] text-[#8B6357] flex items-center justify-center shrink-0 mt-0.5">
                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                          <path
                            d="M12.586 3.586A2 2 0 0 0 11.172 3H5a2 2 0 0 0-2 2v6.172a2 2 0 0 0 .586 1.414l7.828 7.828a2 2 0 0 0 2.828 0l6.172-6.172a2 2 0 0 0 0-2.828l-7.828-7.828Z"
                            fill="#8B6357"
                            fillOpacity="0.18"
                            stroke="#8B6357"
                            strokeWidth={1.9}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                          <circle cx="7.5" cy="7.5" r="1.4" fill="#8B6357" />
                        </svg>
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <p className="text-[9px] font-bold uppercase tracking-wider text-[#8B6357] leading-tight">
                            Local Offer · Near You
                          </p>
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-1">
                          <p className="font-brand font-bold text-xs text-[#352D2A] leading-snug">
                            Oatmeal Wash &amp; Brush
                          </p>
                          <span className="bg-[#FDF1E6] text-[#DE6A07] border border-[#DE6A07]/25 text-[9px] font-bold px-2 py-0.5 rounded-full uppercase whitespace-nowrap shrink-0">
                            SAVE 15%
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: BUILD YOUR PET RECORD */}
        <section id="record" className="wave-section pb-20 sm:pb-24 px-5 sm:px-6 bg-[#F1F6EB]">
          <Wave />
          <div className="max-w-[1120px] mx-auto">
            {/* Section Header: Left-Aligned Title + Semibold Green Subtitle Directly Below */}
            <div className="mb-10">
              <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#587538] mb-3">
                Build Your Pet Record
              </div>
              <h2 className="text-2xl sm:text-3xl lg:text-[38px] font-bold leading-tight text-[#352D2A]">
                Start Your Pet Record.
              </h2>
              <p className="text-sm sm:text-base font-semibold text-[#587538] mt-2.5 leading-relaxed">
                Two ways to build a fuller picture of your pet.
              </p>
            </div>

            {/* Two-Column Record Data Grid */}
            <div className="grid md:grid-cols-2 gap-8">
              {/* Left Column: From Pet Care Professionals */}
              <div>
                <h3 className="text-[19px] font-bold text-[#DE6A07]">From Pet Care Professionals</h3>
                <p className="text-sm text-[#6F6A64] mt-1 mb-5">Records from the people who care for your pet.</p>

                <div className="space-y-3.5">
                  {/* Card 1: Groomers */}
                  <div className="rcard">
                    <div className="ric-orange">
                      <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <circle cx="6" cy="6" r="3" />
                        <circle cx="6" cy="18" r="3" />
                        <line x1="20" y1="4" x2="8.12" y2="15.88" />
                        <line x1="14.47" y1="14.48" x2="20" y2="20" />
                        <line x1="8.12" y1="8.12" x2="12" y2="12" />
                      </svg>
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-base font-semibold text-[#2B2118]">Groomers</div>
                        <div className="text-[13px] text-[#6F6A64] mt-0.5">Grooming · Bathing · Coat care</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate("/grooming")}
                        className="btn-secondary-orange w-full sm:w-auto px-4 py-2 rounded-full text-xs font-semibold inline-flex items-center justify-center shrink-0"
                      >
                        More details
                      </button>
                    </div>
                  </div>

                  {/* Card 2: Daycare & Trainers */}
                  <div className="rcard">
                    <div className="ric-orange opacity-80">
                      <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <circle cx="11" cy="4" r="2" />
                        <circle cx="18" cy="8" r="2" />
                        <circle cx="20" cy="16" r="2" />
                        <path d="M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.045Q6.52 17.48 4.46 16.84A3.5 3.5 0 0 1 5.5 10Z" />
                      </svg>
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div>
                        <div className="text-base font-semibold text-[#2B2118]">Daycare &amp; Trainers</div>
                        <div className="text-[13px] text-[#6F6A64] mt-0.5">Activities · Behavior · Training</div>
                      </div>
                      <span className="soon-green self-start sm:self-center shrink-0">Coming Soon</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: From You */}
              <div>
                <h3 className="text-[19px] font-bold text-[#587538]">From You</h3>
                <p className="text-sm text-[#6F6A64] mt-1 mb-5">Your everyday observations and important records.</p>

                <div className="space-y-3.5">
                  {/* Card 1: Everyday Life */}
                  <div className="rcard">
                    <div className="ric-green">
                      <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
                        <path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                      </svg>
                    </div>
                    <div>
                      <div className="text-base font-semibold text-[#2B2118]">Everyday Life</div>
                      <div className="text-[13px] text-[#6F6A64] mt-0.5">Food · Mood · Activity · Routine</div>
                    </div>
                  </div>

                  {/* Card 2: Vet & Medical */}
                  <div className="rcard">
                    <div className="ric-green">
                      <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
                      </svg>
                    </div>
                    <div>
                      <div className="text-base font-semibold text-[#2B2118]">Vet &amp; Medical</div>
                      <div className="text-[13px] text-[#6F6A64] mt-0.5">Vet visits · Vaccines · Reports</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Record Data Primary CTA */}
            <div className="mt-10 text-center">
              <p className="text-[13px] text-[#6F6A64] mb-3 font-normal">Start record for lifelong well-being.</p>
              <button
                type="button"
                id="record-companion-cta"
                onClick={startPetRecord}
                className="btn-primary w-full sm:w-auto h-[52px] px-9 rounded-full font-medium text-base inline-flex items-center justify-center"
              >
                Talk to your companion now
              </button>
            </div>

            {/* Featured Horizontal Grooming Card */}
            <div id="featured-grooming" className="featured-original scroll-mt-24">
              <div className="fd-media">
                <img src="/images/scissor-dog.webp" alt="A groomer trimming a dog with scissors" />
              </div>

              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#DE6A07]">
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="6" cy="6" r="3" />
                    <circle cx="6" cy="18" r="3" />
                    <line x1="20" y1="4" x2="8.12" y2="15.88" />
                    <line x1="14.47" y1="14.48" x2="20" y2="20" />
                    <line x1="8.12" y1="8.12" x2="12" y2="12" />
                  </svg>
                  <span>Featured Service · Beta</span>
                </span>
                <h3 className="text-xl sm:text-[23px] font-bold text-[#8B6357] mt-2">At-Your-Door Grooming</h3>
                <p className="text-sm text-[#6F6A64] mt-1.5 max-w-[520px] leading-relaxed">
                  Professional grooming, right at your door — and every visit adds to your pet's care record.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row lg:flex-col items-stretch gap-2.5 lg:min-w-[205px]">
                <span className="coupon-original">
                  <svg className="w-4 h-4 shrink-0 text-[#DE6A07]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="3" y="8" width="18" height="4" rx="1" />
                    <path d="M12 8v13" />
                    <path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
                    <path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5" />
                  </svg>
                  <span>
                    <b className="font-bold">Beta Test</b> · New-User Coupon
                  </span>
                </span>
                <button
                  type="button"
                  id="featured-book-now"
                  onClick={() => navigate("/booking")}
                  className="btn-grooming-orange w-full h-[48px] px-7 rounded-full font-medium text-[15px] inline-flex items-center justify-center"
                >
                  Book Now
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3: WHAT YOU GET */}
        <section id="get" className="wave-section pb-20 sm:pb-24 px-5 sm:px-6 bg-white">
          <Wave />
          <div className="max-w-6xl mx-auto">
            <div className="text-center max-w-2xl mx-auto mb-12 space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-widest text-[#587538]">What You Get</span>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#352D2A]">Better Care. Smarter Spending.</h2>
              <p className="text-sm font-light text-[#8B6357]">
                Useful results from what Mutopia learns about your pet.
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-6 items-stretch">
              {/* Card 1: Pet Care Summary */}
              <div className="rounded-3xl p-6 bg-[#FAF7F4] border border-[#DECFC7]/90 hover:border-[#94B46E] transition-all flex flex-col justify-between gap-5">
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <span className="w-9 h-9 rounded-[10px] bg-[#94B46E]/[0.15] text-[#587538] flex items-center justify-center shrink-0">
                      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path
                          d="M3 16.5L7.5 12L11 14.5L15.5 8L21 11.5V19C21 19.5523 20.5523 20 20 20H4C3.44772 20 3 19.5523 3 19V16.5Z"
                          fill="#587538"
                          fillOpacity="0.16"
                        />
                        <path
                          d="M3 14.5H6.2L8.4 9.5L11.6 16.5L14.8 7.5L17.2 12.5H21"
                          stroke="#587538"
                          strokeWidth={1.9}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <path d="M4 20H20" stroke="#587538" strokeWidth={1.6} strokeLinecap="round" strokeOpacity="0.45" />
                      </svg>
                    </span>
                    <h3 className="font-bold text-lg text-[#352D2A] leading-snug">Pet Care Summary</h3>
                  </div>
                  <p className="text-xs sm:text-sm font-normal text-[#8B6357] leading-relaxed">
                    Your pet's weekly wellbeing at a glance.
                  </p>
                </div>

                <div className="rounded-2xl bg-white border border-[#DECFC7]/80 p-4 flex-1 flex flex-col justify-between gap-3.5 shadow-xs">
                  <div className="space-y-3">
                    <div className="text-[10px] font-bold uppercase tracking-widest text-[#587538]">This Week</div>
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-xl bg-[#FAF7F4] border border-[#DECFC7]/70 py-2 px-1 text-[11px] font-semibold text-[#352D2A]">
                        Activity
                      </div>
                      <div className="rounded-xl bg-[#FAF7F4] border border-[#DECFC7]/70 py-2 px-1 text-[11px] font-semibold text-[#352D2A]">
                        Mood
                      </div>
                      <div className="rounded-xl bg-[#FAF7F4] border border-[#DECFC7]/70 py-2 px-1 text-[11px] font-semibold text-[#352D2A]">
                        Care
                      </div>
                    </div>
                    <div className="flex items-end justify-between gap-1.5 h-16 px-1 pt-2">
                      {[
                        { h: 42, bg: "bg-[#D4E2C3]" },
                        { h: 56, bg: "bg-[#C2D8A7]" },
                        { h: 50, bg: "bg-[#C2D8A7]" },
                        { h: 64, bg: "bg-[#94B46E]" },
                        { h: 60, bg: "bg-[#94B46E]" },
                        { h: 72, bg: "bg-[#74954E]" },
                        { h: 68, bg: "bg-[#587538]" },
                      ].map((bar, i) => (
                        <div key={i} className={`flex-1 rounded-t-md ${bar.bg}`} style={{ height: `${bar.h}%` }} />
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-[#DECFC7]/70 text-xs">
                    <span className="font-light text-[#8B6357]">Weight trend</span>
                    <span className="font-bold text-[#587538]">Stable</span>
                  </div>
                </div>
              </div>

              {/* Card 2: Personalized Recommendations */}
              <div className="rounded-3xl p-6 bg-[#FAF7F4] border border-[#DECFC7]/90 hover:border-[#94B46E] transition-all flex flex-col justify-between gap-5">
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <span className="w-9 h-9 rounded-[10px] bg-[#DE6A07]/[0.12] text-[#DE6A07] flex items-center justify-center shrink-0">
                      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path
                          d="M4.5 16.5L15.5 5.5C16.3 4.7 17.7 4.7 18.5 5.5C19.3 6.3 19.3 7.7 18.5 8.5L7.5 19.5C6.7 20.3 5.3 20.3 4.5 19.5C3.7 18.7 3.7 17.3 4.5 16.5Z"
                          fill="#DE6A07"
                          fillOpacity="0.16"
                          stroke="#DE6A07"
                          strokeWidth={1.8}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <path d="M13 8L16 11" stroke="#DE6A07" strokeWidth={1.8} strokeLinecap="round" />
                        <path d="M8 3.5V6.5M6.5 5H9.5" stroke="#DE6A07" strokeWidth={1.7} strokeLinecap="round" />
                        <path d="M19 14.5V17.5M17.5 16H20.5" stroke="#DE6A07" strokeWidth={1.7} strokeLinecap="round" />
                        <circle cx="5" cy="9.5" r="1" fill="#DE6A07" />
                      </svg>
                    </span>
                    <h3 className="font-bold text-lg text-[#352D2A] leading-snug">Personalized Recommendations</h3>
                  </div>
                  <p className="text-xs sm:text-sm font-normal text-[#8B6357] leading-relaxed">
                    Products and services chosen around your pet.
                  </p>
                </div>

                <div className="rounded-2xl bg-white border border-[#DECFC7]/80 p-4 flex-1 flex flex-col justify-between gap-2.5 shadow-xs">
                  <div className="text-[10px] font-bold uppercase tracking-widest text-[#8B6357]">For Your Pet</div>
                  <div className="space-y-2.5 flex-1 flex flex-col justify-center">
                    <div className="rounded-xl bg-[#FAF7F4] border border-[#DECFC7]/70 px-3 py-2 flex items-center gap-2.5">
                      <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#F1F6EB] text-[#587538] shrink-0">
                        Product
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-semibold text-[#352D2A] leading-tight truncate">
                          Oatmeal Soothing Shampoo
                        </div>
                        <div className="text-[10px] font-normal text-[#8B6357] leading-tight mt-0.5">For dry coat</div>
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#FFFBF7] border border-[#DE6A07]/40 px-3 py-2 flex items-center gap-2.5">
                      <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#DE6A07] text-white shrink-0">
                        Service
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-semibold text-[#352D2A] leading-tight truncate">
                          De-shedding Tidy
                        </div>
                        <div className="text-[10px] font-normal text-[#8B6357] leading-tight mt-0.5">
                          Due in 2 weeks
                        </div>
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#FAF7F4] border border-[#DECFC7]/70 px-3 py-2 flex items-center gap-2.5">
                      <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#F5EFEA] text-[#8B6357] shrink-0">
                        Care Idea
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-semibold text-[#352D2A] leading-tight truncate">
                          10-min Undercoat Brush
                        </div>
                        <div className="text-[10px] font-normal text-[#8B6357] leading-tight mt-0.5">2× / week</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Card 3: Useful Local Offers */}
              <div className="rounded-3xl p-6 bg-[#FAF7F4] border border-[#DECFC7]/90 hover:border-[#94B46E] transition-all flex flex-col justify-between gap-5">
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <span className="w-9 h-9 rounded-[10px] bg-[#8B6357]/[0.12] text-[#8B6357] flex items-center justify-center shrink-0">
                      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path
                          d="M12.586 3.586A2 2 0 0 0 11.172 3H5a2 2 0 0 0-2 2v6.172a2 2 0 0 0 .586 1.414l7.828 7.828a2 2 0 0 0 2.828 0l6.172-6.172a2 2 0 0 0 0-2.828l-7.828-7.828Z"
                          fill="#8B6357"
                          fillOpacity="0.16"
                          stroke="#8B6357"
                          strokeWidth={1.9}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <circle cx="7.5" cy="7.5" r="1.4" fill="#8B6357" />
                      </svg>
                    </span>
                    <h3 className="font-bold text-lg text-[#352D2A] leading-snug">Useful Local Offers</h3>
                  </div>
                  <p className="text-xs sm:text-sm font-normal text-[#8B6357] leading-relaxed">
                    Local discounts worth a look.
                  </p>
                </div>

                <div className="rounded-2xl bg-white border border-[#DECFC7]/80 p-4 flex-1 flex flex-col justify-between gap-2.5 shadow-xs">
                  <div className="text-[10px] font-bold uppercase tracking-widest text-[#8B6357]">Near You</div>
                  <div className="space-y-2.5 flex-1 flex flex-col justify-center">
                    <div className="offer-dashed rounded-xl px-3.5 py-2.5 flex items-center justify-between text-xs">
                      <span className="font-medium text-[#352D2A]">Weekend Grooming</span>
                      <span className="font-bold text-[#8B6357]">20% OFF</span>
                    </div>
                    <div className="offer-dashed rounded-xl px-3.5 py-2.5 flex items-center justify-between text-xs">
                      <span className="font-medium text-[#352D2A]">Pet Toys</span>
                      <span className="font-bold text-[#8B6357]">15% OFF</span>
                    </div>
                    <div className="offer-dashed rounded-xl px-3.5 py-2.5 flex items-center justify-between text-xs">
                      <span className="font-medium text-[#352D2A]">Local Pet Outing</span>
                      <span className="font-bold text-[#8B6357]">10% OFF</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4: FOR PARTNERS */}
        <section id="partners" className="wave-section pb-20 sm:pb-24 px-5 sm:px-6 bg-[#FAF7F4]">
          <Wave />
          <div className="max-w-6xl mx-auto">
            <div className="brown-banner rounded-3xl p-7 sm:p-12 text-white">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="space-y-2.5 max-w-xl">
                  <h2 className="text-2xl sm:text-3xl font-bold text-white">Care for pets. Grow with Mutopia.</h2>
                  <p className="text-sm sm:text-base font-light text-white/90 leading-relaxed">
                    For groomers, daycares and trainers — join as a care partner and reach pet families near you.
                  </p>
                </div>
                <a
                  href="mailto:hello@mutopia.ca?subject=Partner%20with%20Mutopia"
                  id="become-partner-cta"
                  className="btn-banner-secondary w-full sm:w-auto px-6 py-3.5 rounded-full font-semibold text-sm inline-flex items-center justify-center gap-2 shrink-0"
                >
                  <span>Become a Partner</span>
                  <span>→</span>
                </a>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* FOOTER */}
      <footer className="wave-section bg-[#352D2A] text-white/80 pb-12 px-5 sm:px-6">
        <Wave />
        <div className="max-w-6xl mx-auto space-y-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-8 border-b border-white/10">
            <a href={isLoggedIn ? undefined : "#top"} onClick={handleBrandClick} className="flex items-center gap-2.5 text-white cursor-pointer">
              <img src="/images/logo-2.png" alt="Mutopia" className="w-7 h-7 object-contain logo-white" />
              <span className="font-bold text-lg tracking-tight">Mutopia pet</span>
            </a>

            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-x-7 gap-y-3 text-sm font-medium">
              <a href="#record" className="hover:text-[#94B46E] transition-colors">
                Build Your Pet Record
              </a>
              <a href="#get" className="hover:text-[#94B46E] transition-colors">
                What You Get
              </a>
              <a href="#partners" className="hover:text-[#94B46E] transition-colors">
                For Partners
              </a>
              <button
                type="button"
                onClick={() => navigate("/grooming")}
                className="text-left font-semibold text-white hover:text-[#DE6A07] transition-colors cursor-pointer"
              >
                Grooming service
              </button>
            </div>
          </div>

          <p className="text-center text-xs font-light text-white/55">
            © 2026 Mutopia · Better Care. Smarter Spending.
          </p>
        </div>
      </footer>

      <LoginModal open={loginOpen} onOpenChange={setLoginOpen} onSuccess={() => navigate(loginDestination)}>
        <div />
      </LoginModal>
    </div>
  );
}
