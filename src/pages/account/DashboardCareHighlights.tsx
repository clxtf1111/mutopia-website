import { ArrowRight, CalendarDays, MapPin, PawPrint } from "lucide-react";
import { Link } from "react-router-dom";

function PreviewLabel() {
  return (
    <span className="rounded-full bg-[#E6F2E7] px-2.5 py-1 text-[10px] font-bold text-[#416B4A]">
      UI preview
    </span>
  );
}

export default function DashboardCareHighlights() {
  return (
    <section aria-label="Care summaries and local offers" className="grid grid-cols-1 gap-4 md:grid-cols-2 sm:gap-5">
      <article className="rounded-xl border border-[#D8E8D9] bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-3 flex items-start justify-between gap-3">
          <span className="flex size-10 items-center justify-center rounded-full bg-[#EAF4EA] text-[#4F8060]">
            <CalendarDays className="size-5" aria-hidden="true" />
          </span>
          <PreviewLabel />
        </div>
        <p className="mb-1 font-comfortaa text-xs font-bold uppercase tracking-wide text-[#4E8060]">Every two weeks</p>
        <h2 className="font-comfortaa text-base font-bold text-[#315B42]">Care summary</h2>
        <p className="mt-2 text-xs leading-5 text-[#75685D]">
          Daily notes, care visits, and changes to watch, brought together in one useful recap.
        </p>
        <Link
          to="/account/reports?tab=weekly"
          className="mt-4 inline-flex items-center gap-2 text-xs font-bold text-[#3F7652] hover:text-[#315F42]"
        >
          Open care summaries <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
        <div className="mt-4 flex items-start gap-2 border-t border-[#E8F0E8] pt-3 text-xs leading-5 text-[#66796A]">
          <PawPrint className="mt-0.5 size-3.5 shrink-0 text-[#5E8A68]" aria-hidden="true" />
          Grooming visit summaries are saved in Care History and feed into this broader care picture.
        </div>
      </article>

      <article className="rounded-xl border border-[#D8E8D9] bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-3 flex items-start justify-between gap-3">
          <span className="flex size-10 items-center justify-center rounded-full bg-[#EAF4EA] text-[#4F8060]">
            <MapPin className="size-5" aria-hidden="true" />
          </span>
          <PreviewLabel />
        </div>
        <p className="mb-1 font-comfortaa text-xs font-bold uppercase tracking-wide text-[#4E8060]">Picked for your pet</p>
        <h2 className="font-comfortaa text-base font-bold text-[#315B42]">Local offers & coupons</h2>
        <p className="mt-2 text-xs leading-5 text-[#75685D]">
          Browse nearby services, products, and activities. Save a coupon to your wallet when you want to use it.
        </p>
        <Link
          to="/account/offers"
          className="mt-4 inline-flex items-center gap-2 text-xs font-bold text-[#3F7652] hover:text-[#315F42]"
        >
          Browse local offers <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </article>
    </section>
  );
}
