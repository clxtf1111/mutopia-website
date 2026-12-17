import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { LoginModal } from "@/components/auth/LoginModal";
import AccountDropdown from "@/components/layout/AccountDropdown";
import { useAuthStore } from "@/components/auth/authStore";
import { getEncryptedItem } from "@/lib/encryption";
import { STORAGE_KEYS } from "@/lib/storageKeys";
import type { MeOut } from "@/lib/api";
import "./PetHome.css";

const Icon = ({ name, className = "icn" }: { name: string; className?: string }) => (
  <svg className={className} aria-hidden="true">
    <use href={`/pet-icons.svg#${name}`} />
  </svg>
);

function Wave() {
  return (
    <svg className="wave" viewBox="0 0 1440 88" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0,54 C230,10 450,6 720,44 C990,82 1210,76 1440,24 L1440,0 L0,0 Z" />
    </svg>
  );
}

/** Faithful React reproduction of the mutopia.pet landing page.
 *  Styles are scoped under .pet-home (see PetHome.css) so they never leak
 *  into the booking / account routes. */
export default function PetHome() {
  const navigate = useNavigate();
  const [loginOpen, setLoginOpen] = useState(false);
  const [loginSuccessPath, setLoginSuccessPath] = useState("/account/dashboard");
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
      } catch { /* ignore */ }
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // isLoggedIn tracks store userInfo (reactive — no hydration delay)
  const isLoggedIn = !!(userInfo && userInfo.email);

  return (
    <div className="pet-home" data-style-scope="20261130">
      {/* NAV */}
      <nav className="nav">
        <div className="wrap nav-in">
          <a className="brand"
            href={isLoggedIn ? undefined : "#top"}
            onClick={isLoggedIn
              ? (e) => { e.preventDefault(); navigate("/account/dashboard"); }
              : (e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }
            }
          >
            <img src="/images/logo.png" alt="Mutopia logo" />
            <b>Mutopia pet</b>
          </a>
          <div className="nlinks">
            <a href="#record">Build Your Pet Record</a>
            <a href="#get">What You Get</a>
            <a href="#partners">For Partners</a>
          </div>
          <div className="ncta">
            {isLoggedIn ? (
              <AccountDropdown userInfo={userInfo} mode="customer" />
            ) : (
              <button
                className="signin"
                style={{ background: "none", border: 0, cursor: "pointer", fontFamily: "inherit" }}
                onClick={() => setLoginOpen(true)}
              >
                Log in/sign up
              </button>
            )}
            <button
              className="btn btn-p btn-sm btn-stack"
              onClick={() => navigate("/grooming")}
            >
              <span className="bt">Book At-Your-Door Grooming</span>
              <i className="featcap">Featured Service · Beta</i>
            </button>
          </div>
        </div>
      </nav>

      {/* HERO */}
      <header className="hero" id="top">
        <div className="wrap hero-grid">
          <div className="hero-copy">
            <div className="chip"><i></i>Personalized Pet Care</div>
            <h1>
              <span className="hl">Personalized<br />Pet Companion</span>
              <em>Better Care. Smarter Spending.</em>
            </h1>
            <p>A companion that learns from your pet's everyday life and professional care records — then helps you make better care choices, find what fits, and spend more wisely.</p>
            <div className="hctas">
              <button className="btn btn-p" onClick={() => navigate("/account/pets")}>Start Your Pet Record</button>
              <button className="btn btn-o btn-stack" onClick={() => navigate("/grooming")}>
                <span className="bt">Book At-Your-Door Grooming</span>
                <i className="featcap">Featured Service · Beta</i>
              </button>
            </div>
            <div className="hero-note">
              <Icon name="i-check-green" className="icn icn-s" />
              Now in beta across Metro Vancouver
            </div>
          </div>
          <div className="hvis">
            <div className="hcard"><img src="/images/pet-puppy-v2.webp" alt="A happy little dog looking up" /></div>
            <div className="pill p1">
              <div className="dot"><Icon name="i-chart" /></div>
              <div><div className="t">Care Summary</div><div className="s">Better care, at a glance</div></div>
            </div>
            <div className="pill p2">
              <div className="dot"><Icon name="i-star" /></div>
              <div><div className="t">Personalised Match</div><div className="s">Products · Services · Routines</div></div>
            </div>
            <div className="pill p3">
              <div className="dot"><Icon name="i-gift" /></div>
              <div><div className="t">Local Offers Near You</div><div className="s">Smarter spending</div></div>
            </div>
          </div>
        </div>
      </header>

      {/* BUILD YOUR PET RECORD */}
      <section className="sec" id="record">
        <Wave />
        <div className="wrap">
          <div className="shead rec-head">
            <div>
              <div className="kicker">Build Your Pet Record</div>
              <h2>Start Your Pet Record.</h2>
            </div>
            <p>Two ways to build a fuller picture of your pet.</p>
          </div>

          <div className="featured">
            <div className="fd-media"><img src="/images/scissor-dog.webp" alt="A groomer trimming a dog with scissors" /></div>
            <div className="fd-body">
              <span className="fd-tag"><Icon name="i-full-grooming" />Featured Service · Beta</span>
              <h3>At-Your-Door Grooming</h3>
              <p className="fd-p">Professional grooming, right at your door — and every visit adds to your pet's care record.</p>
            </div>
            <div className="fd-actions">
              <span className="coupon"><Icon name="i-gift" /><span><b>Beta Test</b> · New-User Coupon</span></span>
              <button className="btn btn-p" onClick={() => navigate("/grooming")}>Book Now</button>
            </div>
          </div>

          <div className="cols">
            <div className="col">
              <h3>From Pet Care Professionals</h3>
              <p className="sub">Records from the people who care for your pet.</p>
              <div className="rcard">
                <div className="ric o"><Icon name="i-full-grooming" /></div>
                <div>
                  <div className="rname">Groomers</div>
                  <div className="rdesc">Grooming · Bathing · Coat care</div>
                </div>
              </div>
              <div className="rcard">
                <div className="ric b"><Icon name="i-pets" /></div>
                <div>
                  <span className="soon">Coming Soon</span>
                  <div className="rname">Daycare &amp; Trainers</div>
                  <div className="rdesc">Activities · Behavior · Training</div>
                </div>
              </div>
            </div>
            <div className="col">
              <h3>From You</h3>
              <p className="sub">Your everyday observations and important records.</p>
              <div className="rcard">
                <div className="ric p"><Icon name="i-home" /></div>
                <div>
                  <div className="rname">Everyday Life</div>
                  <div className="rdesc">Food · Mood · Activity · Routine</div>
                </div>
              </div>
              <div className="rcard">
                <div className="ric b"><Icon name="i-wellness-skin" /></div>
                <div>
                  <div className="rname">Vet &amp; Medical</div>
                  <div className="rdesc">Vet visits · Vaccines · Reports</div>
                </div>
              </div>
            </div>
          </div>

          <div className="rec-cta">
            <button
              className="btn btn-p"
              onClick={() => {
                if (isLoggedIn) {
                  navigate("/account/companion");
                  return;
                }
                setLoginSuccessPath("/account/companion");
                setLoginOpen(true);
              }}
            >
              Talk to your companion now
            </button>
            <p className="rec-cta-sub">Start record for lifelong well-being.</p>
          </div>
        </div>
      </section>

      {/* WHAT YOU GET */}
      <section className="sec get" id="get">
        <Wave />
        <div className="wrap">
          <div className="shead" style={{ textAlign: "center", maxWidth: 560, marginLeft: "auto", marginRight: "auto" }}>
            <div className="kicker">What You Get</div>
            <h2>Better Care. Smarter Spending.</h2>
            <p>Useful results from what Mutopia learns about your pet.</p>
          </div>
          <div className="ggrid">
            <div className="gcard">
              <div className="ghead">
                <div className="ric o"><Icon name="i-chart" /></div>
                <h3>Pet Care Summary</h3>
              </div>
              <p>Your pet's weekly wellbeing at a glance.</p>
              <div className="ui">
                <div className="ui-label">This Week</div>
                <div className="ui-3">
                  <div><Icon name="i-pets" /><div className="l">Activity</div></div>
                  <div><Icon name="i-pet-friendly" /><div className="l">Mood</div></div>
                  <div><Icon name="i-bath-brush" /><div className="l">Care</div></div>
                </div>
                <div className="bars">
                  {[42, 56, 50, 64, 60, 72, 68].map((h, i) => <i key={i} style={{ height: `${h}%` }} />)}
                </div>
                <div className="trend"><span>Weight trend</span><em>Stable</em></div>
              </div>
            </div>
            <div className="gcard">
              <div className="ghead">
                <div className="ric p"><Icon name="i-star" /></div>
                <h3>Personalized Recommendations</h3>
              </div>
              <p>Products and services chosen around your pet.</p>
              <div className="ui">
                <div className="ui-label">For Your Pet</div>
                <div className="rec-row"><div className="rec-ico"><Icon name="i-shop" /></div><div className="lb">PRODUCT</div></div>
                <div className="rec-row"><div className="rec-ico"><Icon name="i-full-grooming" /></div><div className="lb">SERVICE</div></div>
                <div className="rec-row"><div className="rec-ico"><Icon name="i-star" /></div><div className="lb">CARE IDEA</div></div>
              </div>
            </div>
            <div className="gcard">
              <div className="ghead">
                <div className="ric o"><Icon name="i-gift" /></div>
                <h3>Useful Local Offers</h3>
              </div>
              <p>Local discounts worth a look.</p>
              <div className="ui">
                <div className="ui-label">Near You</div>
                <div className="of"><span className="n"><Icon name="i-bath-brush" />Weekend Grooming</span><span className="d">20% OFF</span></div>
                <div className="of"><span className="n"><Icon name="i-shop" />Pet Toys</span><span className="d">15% OFF</span></div>
                <div className="of"><span className="n"><Icon name="i-target" />Local Pet Outing</span><span className="d">10% OFF</span></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PARTNERS */}
      <section className="sec" id="partners">
        <Wave />
        <div className="wrap">
          <div className="pband">
            <div>
              <h2>Care for pets. Grow with Mutopia.</h2>
              <p>For groomers, daycares and trainers — join as a care partner and reach pet families near you.</p>
            </div>
            <a className="btn btn-w btn-o" href="mailto:hello@mutopia.ca?subject=Partner%20with%20Mutopia">
              Become a Partner <Icon name="i-button-arrow" />
            </a>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer>
        <Wave />
        <div className="wrap">
          <div className="fgrid">
            <div className="fbrand">
              <img src="/images/logo.png" alt="Mutopia" />
              <b>Mutopia pet</b>
            </div>
            <div className="flinks">
              <a href="#record">Build Your Pet Record</a>
              <a href="#get">What You Get</a>
              <a href="#partners">For Partners</a>
              <span className="featwrap">
                <button style={{ background: "none", border: 0, padding: 0, cursor: "pointer", font: "inherit", color: "inherit" }} onClick={() => navigate("/grooming")}>Book Grooming</button>
                <i className="featcap">Featured Service · Beta</i>
              </span>
            </div>
          </div>
          <div className="fcopy">© 2026 Mutopia · Better Care. Smarter Spending.</div>
        </div>
      </footer>

      <LoginModal open={loginOpen} onOpenChange={setLoginOpen} onSuccess={() => navigate(loginSuccessPath)}>
        <div />
      </LoginModal>
    </div>
  );
}
