import { useState } from "react";
import { ArrowRight, CalendarDays, FileHeart, HeartPulse, PawPrint, Scissors, Sparkles } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import AccountContentContainer from "@/components/layout/AccountContentContainer";

type HistoryTab = "summary" | "daily" | "grooming" | "medical";

const previewPets = [
  { id: "mochi", name: "Mochi", kind: "Cavapoo · 5 years" },
  { id: "poppy", name: "Poppy", kind: "Golden Retriever · 8 years" },
];

const tabs: { id: HistoryTab; label: string; icon: typeof HeartPulse }[] = [
  { id: "summary", label: "Care Summary", icon: Sparkles },
  { id: "daily", label: "Daily notes", icon: CalendarDays },
  { id: "grooming", label: "Grooming", icon: Scissors },
  { id: "medical", label: "Medical", icon: HeartPulse },
];

function PreviewTag() {
  return <span className="rounded-full border border-[#D8E8D9] bg-[#F1F8F1] px-2.5 py-1 text-[10px] font-bold text-[#416B4A]">Sample preview · not saved</span>;
}

export default function CareHistoryPreview() {
  const [searchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab") as HistoryTab | null;
  const [activePetId, setActivePetId] = useState(previewPets[0].id);
  const [activeTab, setActiveTab] = useState<HistoryTab>(requestedTab && tabs.some((tab) => tab.id === requestedTab) ? requestedTab : "summary");
  const activePet = previewPets.find((pet) => pet.id === activePetId) ?? previewPets[0];

  return (
    <div className="pet-care-theme min-h-full w-full">
      <AccountContentContainer className="px-5 pb-10 pt-6 sm:px-6 sm:pb-12 sm:pt-8">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-2 flex items-center gap-2 font-comfortaa text-xs font-bold uppercase tracking-[0.13em] text-[#4E8060]"><PawPrint className="size-4" aria-hidden="true" /> Pet-specific records</p>
            <h1 className="font-comfortaa text-2xl font-bold text-[#315B42] sm:text-[30px]">Care History</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#66796A]">Daily notes, salon handoffs, and medical visit summaries stay organized around each pet.</p>
          </div>
          <PreviewTag />
        </div>

        <div className="mb-5 rounded-xl border border-[#D8E8D9] bg-[#F7FBF7] p-4 text-xs leading-5 text-[#58715D]">This is a visual example using fictional records. Two-week summaries and medical reports are not generated or saved by this preview.</div>

        <div className="mb-5 flex gap-2 overflow-x-auto pb-1" aria-label="Choose a pet">
          {previewPets.map((pet) => <button key={pet.id} type="button" onClick={() => setActivePetId(pet.id)} aria-pressed={activePet.id === pet.id} className={`shrink-0 rounded-full border px-4 py-2 text-left ${activePet.id === pet.id ? "border-[#77A581] bg-[#EAF4EA] text-[#315B42]" : "border-[#E1E8E1] bg-white text-[#687B6C]"}`}><span className="block text-sm font-bold">{pet.name}</span><span className="block text-[10px]">{pet.kind}</span></button>)}
        </div>

        <nav className="mb-5 flex gap-2 overflow-x-auto border-b border-[#E3ECE3] pb-2" aria-label="Care history sections">
          {tabs.map(({ id, label, icon: Icon }) => <button key={id} type="button" onClick={() => setActiveTab(id)} aria-pressed={activeTab === id} className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold sm:px-4 sm:text-sm ${activeTab === id ? "bg-[#EAF4EA] text-[#315B42]" : "text-[#66796A] hover:bg-[#F7FBF7]"}`}><Icon className="size-4" aria-hidden="true" />{label}</button>)}
        </nav>

        {activeTab === "summary" && <div className="space-y-4">
          <section className="rounded-2xl border border-[#D8E8D9] bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#4E8060]"><Sparkles className="size-4" aria-hidden="true" /> Two-week Care Summary</p><h2 className="font-comfortaa text-lg font-bold text-[#315B42]">{activePet.name} · Dec 1–14, 2026</h2></div><span className="rounded-full bg-[#F7FBF7] px-3 py-1 text-[10px] font-semibold text-[#58715D]">Example report</span></div>
            <p className="mt-4 max-w-4xl text-sm leading-6 text-[#526B57]">Across the notes recorded during this period, {activePet.name}’s appetite and mood were usually steady. One entry noted softer stool, followed by a later note that it had returned to usual. Walks and play were recorded on six days. Keep observing and contact your veterinarian if a concern returns or worsens.</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-3"><div className="rounded-xl bg-[#F7FBF7] p-4"><p className="text-[10px] font-bold uppercase tracking-wide text-[#718174]">Daily check-ins</p><p className="mt-1 font-comfortaa text-xl font-bold text-[#315B42]">8 days</p><p className="mt-1 text-xs text-[#718174]">Notes saved in this period</p></div><div className="rounded-xl bg-[#F7FBF7] p-4"><p className="text-[10px] font-bold uppercase tracking-wide text-[#718174]">Activity noted</p><p className="mt-1 font-comfortaa text-xl font-bold text-[#315B42]">158 min</p><p className="mt-1 text-xs text-[#718174]">Across six recorded days</p></div><div className="rounded-xl bg-[#F7FBF7] p-4"><p className="text-[10px] font-bold uppercase tracking-wide text-[#718174]">Care events</p><p className="mt-1 font-comfortaa text-xl font-bold text-[#315B42]">2 visits</p><p className="mt-1 text-xs text-[#718174]">One salon · one clinic</p></div></div>
            <div className="mt-5 grid gap-3 md:grid-cols-2"><article className="rounded-xl border border-[#E3ECE3] p-4"><p className="flex items-center gap-2 text-xs font-bold text-[#315B42]"><Scissors className="size-4 text-[#4F8060]" /> Grooming · Nov 27</p><p className="mt-2 text-xs leading-5 text-[#66796A]">Cedar Paws Studio noted a dry coat and shared aftercare suggestions.</p><button type="button" onClick={() => setActiveTab("grooming")} className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#3F7652]">Open grooming summary <ArrowRight className="size-3.5" /></button></article><article className="rounded-xl border border-[#E3ECE3] p-4"><p className="flex items-center gap-2 text-xs font-bold text-[#315B42]"><HeartPulse className="size-4 text-[#4F8060]" /> Medical visit · Dec 3</p><p className="mt-2 text-xs leading-5 text-[#66796A]">A clinic visit was recorded for skin irritation, with a follow-up note to monitor changes.</p><button type="button" onClick={() => setActiveTab("medical")} className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#3F7652]">Open medical summary <ArrowRight className="size-3.5" /></button></article></div>
            <p className="mt-4 rounded-lg bg-[#F7FBF7] px-3 py-2 text-[11px] leading-5 text-[#718174]">A Care Summary brings together recorded events and observations. It is not a veterinary diagnosis and should keep links to each original record.</p>
          </section>
          <div className="flex flex-wrap gap-3"><Link to="/preview/pet-companion?scenario=daily" className="inline-flex items-center gap-2 rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white">Open Companion preview <ArrowRight className="size-4" /></Link><Link to="/preview/medical-visit" className="inline-flex items-center gap-2 rounded-lg border border-[#CFE0D0] bg-white px-4 py-2.5 text-sm font-bold text-[#3F7652]">Preview a medical conversation <ArrowRight className="size-4" /></Link></div>
        </div>}

        {activeTab === "daily" && <section className="rounded-2xl border border-[#D8E8D9] bg-white p-5 shadow-sm sm:p-6"><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><p className="mb-1 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#4E8060]"><CalendarDays className="size-4" /> Last 14 days</p><h2 className="font-comfortaa text-lg font-bold text-[#315B42]">Daily check-ins for {activePet.name}</h2></div><PreviewTag /></div><div className="space-y-3">{[{ day: "Dec 14", appetite: "Normal", stool: "Normal", mood: "Good", activity: "32-minute walk" }, { day: "Dec 12", appetite: "Ate less at breakfast", stool: "Normal", mood: "Good", activity: "Indoor play" }, { day: "Dec 9", appetite: "Normal", stool: "Normal", mood: "Good", activity: "26-minute walk" }, { day: "Dec 6", appetite: "Normal", stool: "Softer than usual", mood: "A little quiet", activity: "Short walk" }].map((record) => <article key={record.day} className="rounded-xl border border-[#E7EEE7] p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-comfortaa text-sm font-bold text-[#315B42]">{record.day}, 2026</h3><span className="text-[10px] text-[#718174]">{record.activity}</span></div><div className="mt-3 grid gap-2 sm:grid-cols-3"><p className="rounded-lg bg-[#F7FBF7] px-3 py-2 text-xs text-[#58715D]">Appetite · {record.appetite}</p><p className="rounded-lg bg-[#F7FBF7] px-3 py-2 text-xs text-[#58715D]">Stool · {record.stool}</p><p className="rounded-lg bg-[#F7FBF7] px-3 py-2 text-xs text-[#58715D]">Mood · {record.mood}</p></div></article>)}</div></section>}

        {activeTab === "grooming" && <section className="rounded-2xl border border-[#D8E8D9] bg-white p-5 shadow-sm sm:p-6"><div className="mb-4 flex flex-wrap items-start justify-between gap-3"><div><p className="mb-1 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#4E8060]"><Scissors className="size-4" /> Service handoff</p><h2 className="font-comfortaa text-lg font-bold text-[#315B42]">Grooming summaries for {activePet.name}</h2></div><PreviewTag /></div><details open className="rounded-xl border border-[#E3ECE3] p-4"><summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2"><span><strong className="block text-sm text-[#315B42]">Cedar Paws Studio · In-store grooming</strong><span className="mt-1 block text-xs text-[#718174]">Nov 27, 2026 · Shared by the salon</span></span><FileHeart className="size-5 text-[#4F8060]" /></summary><div className="mt-4 border-t border-[#E8F0E8] pt-4"><p className="text-xs font-bold uppercase tracking-wide text-[#4E8060]">Care summary</p><p className="mt-2 text-sm leading-6 text-[#526B57]">Coat felt slightly dry around the back. Ears and eyes looked clear during the grooming check. The salon suggested brushing regularly and watching for persistent itching.</p><div className="mt-4 grid gap-2 sm:grid-cols-2"><p className="rounded-lg bg-[#F7FBF7] p-3 text-xs leading-5 text-[#58715D]">Coat & skin · Dryness noted; no urgent concern identified in this sample.</p><p className="rounded-lg bg-[#F7FBF7] p-3 text-xs leading-5 text-[#58715D]">Aftercare · Brush gently and monitor for ongoing irritation.</p></div><p className="mt-3 text-[10px] text-[#829184]">Source: Cedar Paws Studio · Example photos would appear here.</p></div></details></section>}

        {activeTab === "medical" && <section className="rounded-2xl border border-[#D8E8D9] bg-white p-5 shadow-sm sm:p-6"><div className="mb-4 flex flex-wrap items-start justify-between gap-3"><div><p className="mb-1 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#4E8060]"><HeartPulse className="size-4" /> Veterinary care</p><h2 className="font-comfortaa text-lg font-bold text-[#315B42]">Medical visit history for {activePet.name}</h2></div><PreviewTag /></div><details open className="rounded-xl border border-[#E3ECE3] p-4"><summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2"><span><strong className="block text-sm text-[#315B42]">North Shore Veterinary Clinic · Skin irritation</strong><span className="mt-1 block text-xs text-[#718174]">Dec 3, 2026 · Visit summary</span></span><FileHeart className="size-5 text-[#4F8060]" /></summary><div className="mt-4 grid gap-3 border-t border-[#E8F0E8] pt-4 sm:grid-cols-2"><div><p className="text-[10px] font-bold uppercase tracking-wide text-[#718174]">Why we went</p><p className="mt-1 text-sm leading-5 text-[#526B57]">Itching and redness noticed at home.</p></div><div><p className="text-[10px] font-bold uppercase tracking-wide text-[#718174]">Clinic findings</p><p className="mt-1 text-sm leading-5 text-[#526B57]">The clinic asked the owner to monitor the skin and call back if it worsens.</p></div><div><p className="text-[10px] font-bold uppercase tracking-wide text-[#718174]">Treatment / follow-up</p><p className="mt-1 text-sm leading-5 text-[#526B57]">Follow the clinic’s written instructions; follow up if irritation continues.</p></div><div><p className="text-[10px] font-bold uppercase tracking-wide text-[#718174]">Documents</p><p className="mt-1 text-sm leading-5 text-[#3F7652]">Visit summary.pdf · Invoice.jpg</p></div></div><p className="mt-4 rounded-lg bg-[#F7FBF7] px-3 py-2 text-[11px] leading-5 text-[#718174]">This record summarizes owner notes and clinic documents. The clinic is the source for medical findings and advice.</p></details><Link to="/preview/medical-visit" className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-[#3F7652]">Add a medical visit through Companion <ArrowRight className="size-4" /></Link></section>}
      </AccountContentContainer>
    </div>
  );
}
