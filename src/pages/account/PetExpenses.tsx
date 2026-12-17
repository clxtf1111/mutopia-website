import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Camera, Check, PawPrint, Plus, Receipt, Search, X } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { useAccountStore } from "@/components/account/accountStore";
import AccountContentContainer from "@/components/layout/AccountContentContainer";

type Expense = { id: string; merchant: string; category: string; date: string; amount: number; petName: string; note: string; receiptName?: string };
const startingExpenses: Expense[] = [
  { id: "e1", merchant: "Paws & Co. Market", category: "Food & treats", date: "2026-12-14", amount: 228.4, petName: "Household / multiple pets", note: "Food and treats" },
  { id: "e2", merchant: "Westside Animal Hospital", category: "Medical", date: "2026-12-11", amount: 210, petName: "Milo", note: "Clinic visit and medication" },
  { id: "e3", merchant: "Cedar Paws Studio", category: "Grooming", date: "2026-12-08", amount: 180, petName: "Milo", note: "Salon visits" },
  { id: "e4", merchant: "Paw Pantry", category: "Supplies", date: "2026-12-06", amount: 110, petName: "Household / multiple pets", note: "Leash and waste bags" },
  { id: "e5", merchant: "North Shore Pet Supply", category: "Other", date: "2026-12-02", amount: 71.6, petName: "Household / multiple pets", note: "Pet care items" },
  { id: "e6", merchant: "Paws & Co. Market", category: "Food & treats", date: "2026-11-18", amount: 145, petName: "Household / multiple pets", note: "Monthly food" },
  { id: "e7", merchant: "North Shore Animal Clinic", category: "Medical", date: "2026-11-05", amount: 375, petName: "Milo", note: "Annual check-up" },
];
const categoryColors: Record<string, string> = { "Food & treats": "#5F8A67", Medical: "#80AFC0", Grooming: "#D6A06A", Supplies: "#A7B96D", Other: "#A89BBE", "Daycare & training": "#D18E8E", "Travel & activities": "#6C9DA0" };

export default function PetExpenses() {
  const { pets, fetchPets } = useAccountStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const [expenses, setExpenses] = useState(startingExpenses);
  const [formOpen, setFormOpen] = useState(false);
  const [merchant, setMerchant] = useState("");
  const [category, setCategory] = useState("Supplies");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [amount, setAmount] = useState("");
  const [petName, setPetName] = useState("Household / multiple pets");
  const [note, setNote] = useState("");
  const [receipt, setReceipt] = useState<File | null>(null);
  const [search, setSearch] = useState("");
  const [selectedMonth, setSelectedMonth] = useState("2026-12");
  const [savedMessage, setSavedMessage] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { void fetchPets(); }, [fetchPets]);
  useEffect(() => {
    if (searchParams.get("new") === "1") {
      setFormOpen(true);
      setSearchParams((params) => { params.delete("new"); return params; }, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const monthExpenses = useMemo(() => expenses.filter((expense) => expense.date.slice(0, 7) === selectedMonth), [expenses, selectedMonth]);
  const filteredExpenses = useMemo(() => monthExpenses.filter((expense) => `${expense.merchant} ${expense.category} ${expense.petName} ${expense.note}`.toLowerCase().includes(search.toLowerCase())), [monthExpenses, search]);
  const monthTotal = useMemo(() => monthExpenses.reduce((total, expense) => total + expense.amount, 0), [monthExpenses]);
  const categoryTotals = useMemo(() => {
    const totals = new Map<string, number>();
    monthExpenses.forEach((expense) => totals.set(expense.category, (totals.get(expense.category) ?? 0) + expense.amount));
    return Array.from(totals.entries()).sort((a, b) => b[1] - a[1]);
  }, [monthExpenses]);
  const monthLabel = new Date(`${selectedMonth}-01T12:00:00`).toLocaleDateString("en-CA", { month: "long", year: "numeric" });
  const chartGradient = categoryTotals.length
    ? `conic-gradient(${categoryTotals.reduce<{ stops: string[]; total: number }>((state, [category, value]) => { const start = state.total; const end = start + (value / monthTotal) * 100; state.stops.push(`${categoryColors[category] ?? "#8AAB8E"} ${start}% ${end}%`); state.total = end; return state; }, { stops: [], total: 0 }).stops.join(", ")})`
    : "conic-gradient(#E7EEE7 0% 100%)";

  const saveExpense = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const numericAmount = Number(amount);
    if (!merchant.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0) return;
    setExpenses((current) => [{ id: `e-${Date.now()}`, merchant: merchant.trim(), category, date, amount: numericAmount, petName, note: note.trim(), receiptName: receipt?.name }, ...current]);
    setSelectedMonth(date.slice(0, 7));
    setMerchant(""); setAmount(""); setNote(""); setReceipt(null); setPetName("Household / multiple pets");
    if (fileInputRef.current) fileInputRef.current.value = "";
    setFormOpen(false); setSavedMessage("Added to this screen’s preview. It has not been uploaded or saved to your account.");
  };

  return (
    <div className="pet-care-theme flex min-h-full w-full flex-col">
      <AccountContentContainer className="flex-1 px-5 pb-8 sm:px-6 sm:pb-10">
        <div className="mb-5 flex flex-col gap-3 sm:mb-7 sm:flex-row sm:items-end sm:justify-between"><div><p className="mb-2 flex items-center gap-2 font-comfortaa text-xs font-bold uppercase tracking-[0.13em] text-[#4E8060]"><Receipt className="size-4" aria-hidden="true" /> Household record</p><h1 className="font-['Comfortaa:Bold',sans-serif] text-2xl font-bold text-[#315B42] sm:text-[30px]">Pet Spending</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[#66796A]">Keep pet-related purchases in one place, including receipts for food, clinic visits, grooming, and supplies.</p></div><button type="button" onClick={() => setFormOpen((open) => !open)} className="inline-flex items-center justify-center gap-2 self-start rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#315F42] sm:self-auto"><Plus className="size-4" aria-hidden="true" /> Add expense</button></div>

        <div className="mb-5 rounded-xl border border-[#D8E8D9] bg-[#F7FBF7] px-4 py-3 text-sm leading-6 text-[#58715D]">Household-level spending: a receipt may include purchases for several pets, so this list is not attached to one pet’s transferable care profile. You can optionally tag an expense to a pet when it is clear.</div>
        {savedMessage && <div role="status" className="mb-4 flex items-start justify-between gap-3 rounded-lg border border-[#D8E8D9] bg-white px-3 py-2 text-xs leading-5 text-[#4F7156]">{savedMessage}<button type="button" onClick={() => setSavedMessage("")} aria-label="Dismiss message"><X className="size-4" /></button></div>}

        <section className="mb-5 rounded-2xl border border-[#D8E8D9] bg-white p-4 shadow-sm sm:p-5" aria-labelledby="monthly-breakdown-title"><div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-semibold text-[#69806D]">Monthly overview</p><h2 id="monthly-breakdown-title" className="mt-1 font-comfortaa text-lg font-bold text-[#315B42]">Spending breakdown</h2></div><label className="text-xs font-semibold text-[#58715D]">Month<select value={selectedMonth} onChange={(event) => setSelectedMonth(event.target.value)} className="ml-2 rounded-lg border border-[#D8E8D9] bg-white px-3 py-2 text-sm text-[#3D5142]"><option value="2026-12">December 2026</option><option value="2026-11">November 2026</option></select></label></div>
          <div className="grid items-center gap-6 md:grid-cols-[minmax(210px,.75fr)_minmax(0,1fr)]"><div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center"><div role="img" aria-label={`${monthLabel} pet spending total $${monthTotal.toFixed(2)} by category`} className="relative size-48 shrink-0 rounded-full" style={{ background: chartGradient }}><div className="absolute inset-[20%] flex flex-col items-center justify-center rounded-full bg-white text-center"><span className="text-[10px] font-semibold uppercase tracking-wide text-[#69806D]">{monthLabel}</span><strong className="mt-1 font-comfortaa text-xl text-[#315B42]">${monthTotal.toFixed(2)}</strong><span className="text-[10px] text-[#718174]">{monthExpenses.length} records</span></div></div></div><div className="grid gap-2 sm:grid-cols-2">{categoryTotals.map(([category, value]) => <div key={category} className="flex items-center gap-2 rounded-lg bg-[#F8FBF8] px-3 py-2"><span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: categoryColors[category] ?? "#8AAB8E" }} aria-hidden="true" /><span className="min-w-0 flex-1 text-xs font-semibold text-[#58715D]">{category}</span><span className="text-xs tabular-nums text-[#718174]">{monthTotal ? Math.round((value / monthTotal) * 100) : 0}%</span><strong className="text-sm tabular-nums text-[#315B42]">${value.toFixed(2)}</strong></div>)}{categoryTotals.length === 0 && <p className="text-sm text-[#718174]">No spending recorded for this month yet.</p>}</div></div>
          <div className="mt-4 grid gap-3 border-t border-[#E8F0E8] pt-4 sm:grid-cols-2"><article><p className="text-xs font-semibold text-[#69806D]">Household records</p><p className="mt-1 text-sm text-[#526B57]">{monthExpenses.length} purchases in {monthLabel}</p></article><article><p className="text-xs font-semibold text-[#69806D]">Pet profiles</p><p className="mt-1 text-sm text-[#526B57]">{pets.length} linked · pet assignment is optional</p></article></div>
        </section>

        {formOpen && <form onSubmit={saveExpense} className="mb-5 rounded-2xl border border-[#CFE0D0] bg-white p-4 shadow-sm sm:p-5"><div className="mb-4 flex items-center justify-between gap-3"><div><h2 className="font-comfortaa text-base font-bold text-[#315B42]">Add a pet expense</h2><p className="mt-1 text-xs text-[#718174]">Take a receipt photo or enter the details. Saving here is preview-only.</p></div><button type="button" onClick={() => setFormOpen(false)} aria-label="Close expense form" className="rounded-full p-2 text-[#748579] hover:bg-[#F2F8F2]"><X className="size-4" /></button></div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"><label className="text-xs font-semibold text-[#58715D]">Store or provider<input required value={merchant} onChange={(event) => setMerchant(event.target.value)} placeholder="e.g. local pet shop" className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal text-[#3D5142] outline-none focus:border-[#77A581]" /></label><label className="text-xs font-semibold text-[#58715D]">Amount<input required min="0.01" step="0.01" type="number" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="$0.00" className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal text-[#3D5142] outline-none focus:border-[#77A581]" /></label><label className="text-xs font-semibold text-[#58715D]">Category<select value={category} onChange={(event) => setCategory(event.target.value)} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] bg-white px-3 py-2.5 text-sm font-normal text-[#3D5142]"><option>Supplies</option><option>Food & treats</option><option>Medical</option><option>Grooming</option><option>Daycare & training</option><option>Travel & activities</option><option>Other</option></select></label><label className="text-xs font-semibold text-[#58715D]">Purchase date<input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal text-[#3D5142]" /></label><label className="text-xs font-semibold text-[#58715D]">Pet (optional)<select value={petName} onChange={(event) => setPetName(event.target.value)} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] bg-white px-3 py-2.5 text-sm font-normal text-[#3D5142]"><option>Household / multiple pets</option>{pets.map((pet) => <option key={pet.id}>{pet.name}</option>)}</select></label><label className="text-xs font-semibold text-[#58715D]">Short note<input value={note} onChange={(event) => setNote(event.target.value)} placeholder="What was this for?" className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal text-[#3D5142]" /></label></div>
          <div className="mt-4 flex flex-wrap items-center gap-3"><input ref={fileInputRef} type="file" accept="image/*,.pdf,application/pdf" capture="environment" className="sr-only" onChange={(event) => setReceipt(event.target.files?.[0] ?? null)} aria-label="Choose a receipt photo or PDF" /><button type="button" onClick={() => fileInputRef.current?.click()} className="inline-flex items-center gap-2 rounded-lg border border-[#CFE0D0] bg-[#F7FBF7] px-3 py-2 text-sm font-semibold text-[#3F7652] hover:bg-[#EEF6EE]"><Camera className="size-4" aria-hidden="true" /> Add receipt photo or PDF</button>{receipt && <span className="text-xs text-[#5C715F]">{receipt.name} · preview only</span>}<button type="submit" className="ml-auto inline-flex items-center gap-2 rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#315F42]"><Check className="size-4" aria-hidden="true" /> Add to preview</button></div>
        </form>}

        <section className="rounded-2xl border border-[#D8E8D9] bg-white p-4 shadow-sm sm:p-5"><div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="font-comfortaa text-base font-bold text-[#315B42]">Spending history</h2><p className="mt-1 text-xs text-[#718174]">A household list, with an optional pet tag for single-pet purchases.</p></div><label className="relative block sm:w-64"><span className="sr-only">Search spending history</span><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#829184]" aria-hidden="true" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search purchases" className="w-full rounded-lg border border-[#D8E8D9] py-2 pl-9 pr-3 text-sm text-[#3D5142] outline-none focus:border-[#77A581]" /></label></div>
          <div className="space-y-2">{filteredExpenses.map((expense) => <article key={expense.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-[#E7EEE7] p-3 sm:p-4"><span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#F2F8F2] text-[#4E8060]"><Receipt className="size-5" aria-hidden="true" /></span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-x-2 gap-y-1"><h3 className="text-sm font-bold text-[#385A42]">{expense.merchant}</h3><span className="rounded-full bg-[#F1F8F1] px-2 py-0.5 text-[10px] font-semibold text-[#5C765F]">{expense.category}</span></div><p className="mt-1 text-xs text-[#718174]">{new Date(`${expense.date}T12:00:00`).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" })}{expense.petName ? ` · ${expense.petName}` : ""}{expense.note ? ` · ${expense.note}` : ""}</p>{expense.receiptName && <p className="mt-1 text-[11px] text-[#58715D]">Receipt: {expense.receiptName}</p>}</div><strong className="ml-auto font-comfortaa text-base text-[#315B42]">${expense.amount.toFixed(2)}</strong></article>)}{filteredExpenses.length === 0 && <div className="rounded-xl bg-[#F7FBF7] p-8 text-center text-sm text-[#718174]">No matching expenses. Try a different search.</div>}</div>
        </section>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E1EAE1] bg-white px-4 py-3"><p className="flex items-center gap-2 text-xs leading-5 text-[#687B6C]"><PawPrint className="size-4 shrink-0 text-[#5F8A67]" aria-hidden="true" />Pet medical and grooming reports live in each pet’s Care History.</p><Link to="/account/reports" className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-[#3F7652]">Care History <ArrowRight className="size-4" aria-hidden="true" /></Link></div>
      </AccountContentContainer>
    </div>
  );
}
