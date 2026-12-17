import { ArrowRight, Camera, MessageCircle, Plus, Receipt, Utensils } from "lucide-react";
import { Link } from "react-router-dom";

const quickPrompts = [
  { label: "Food & water", icon: Utensils },
  { label: "Mood & bathroom", icon: MessageCircle },
  { label: "Activity", icon: Plus },
  { label: "Photo or receipt", icon: Camera },
];

export default function DashboardCompanionCard() {
  return (
    <section className="overflow-hidden rounded-2xl border border-[#CFE3D2] bg-[#F1F8F1] shadow-sm">
      <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
        <div>
          <p className="mb-2 flex items-center gap-2 font-comfortaa text-xs font-bold uppercase tracking-[0.13em] text-[#4E8060]">
            <MessageCircle className="size-4" aria-hidden="true" /> Your pet-care companion
          </p>
          <h2 className="font-comfortaa text-xl font-bold text-[#315B42] sm:text-2xl">How is your pet doing today?</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-[#5F7464]">
            Add a small daily note, ask a care question, or save a photo or receipt. Your notes become part of your pet’s care history.
          </p>
          <Link to="/account/companion" className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#315F42]">
            Open Pet Companion <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
        <div className="rounded-xl border border-[#DCEBDD] bg-white p-4">
          <p className="mb-3 text-xs font-bold uppercase tracking-wide text-[#65806B]">Quick check-in</p>
          <div className="grid grid-cols-2 gap-2">
            {quickPrompts.map(({ label, icon: Icon }) => (
              <Link key={label} to="/account/companion" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#E3ECE3] bg-[#FBFDFB] px-3 py-2 text-left text-xs font-semibold text-[#45634D] hover:border-[#91B69A] hover:bg-[#F1F8F1]">
                <Icon className="size-4 shrink-0 text-[#4E8060]" aria-hidden="true" /> {label}
              </Link>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2 text-xs text-[#758779]"><Receipt className="size-3.5" aria-hidden="true" /> Health visit, medication, movement, and spending notes fit here too.</div>
        </div>
      </div>
    </section>
  );
}
