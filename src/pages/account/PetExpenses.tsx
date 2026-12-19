import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Camera, PawPrint, Plus, Receipt, Search, Trash2, X } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { useAccountStore } from "@/components/account/accountStore";
import AccountContentContainer from "@/components/layout/AccountContentContainer";
import { createPetSpend, deletePetSpendReceipt, getPetSpending, uploadPetSpendReceipt, type PetSpendOut, type PetSpendingCategory } from "@/lib/api";

const categoryLabels: Record<PetSpendingCategory, string> = {
  food: "Food & treats",
  medical: "Medical",
  grooming: "Grooming",
  supplies: "Supplies",
  daycare_training: "Daycare & training",
  other: "Other",
};
const categoryColors: Record<PetSpendingCategory, string> = {
  food: "#5F8A67",
  medical: "#80AFC0",
  grooming: "#D6A06A",
  supplies: "#A7B96D",
  daycare_training: "#D18E8E",
  other: "#A89BBE",
};

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function localDate() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function currency(value: number | string) {
  return new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" }).format(Number(value) || 0);
}

export default function PetExpenses() {
  const { pets, fetchPets } = useAccountStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const [expenses, setExpenses] = useState<PetSpendOut[]>([]);
  const [summary, setSummary] = useState<{ total_amount: number | string; category_totals: Array<{ category: PetSpendingCategory; amount: number | string; count: number }> } | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [merchant, setMerchant] = useState("");
  const [category, setCategory] = useState<PetSpendingCategory>("supplies");
  const [date, setDate] = useState(localDate);
  const [amount, setAmount] = useState("");
  const [petId, setPetId] = useState("");
  const [note, setNote] = useState("");
  const [receipt, setReceipt] = useState<File | null>(null);
  const [search, setSearch] = useState("");
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [savedMessage, setSavedMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const spendingSubmissionKeyRef = useRef("");

  const newSpendingSubmissionKey = () => typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `spend-${Date.now()}-${Math.random().toString(36).slice(2)}`;

  useEffect(() => { void fetchPets(); }, [fetchPets]);
  useEffect(() => {
    if (searchParams.get("new") === "1") {
      spendingSubmissionKeyRef.current = newSpendingSubmissionKey();
      setFormOpen(true);
      setSearchParams((params) => { params.delete("new"); return params; }, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const loadSpending = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const result = await getPetSpending({ month: selectedMonth });
      setExpenses(result.items);
      setSummary({ total_amount: result.total_amount, category_totals: result.category_totals });
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Could not load spending history.");
    } finally {
      setIsLoading(false);
    }
  }, [selectedMonth]);

  useEffect(() => { void loadSpending(); }, [loadSpending]);

  const petNames = useMemo(() => new Map(pets.map((pet) => [pet.id, pet.name])), [pets]);
  const filteredExpenses = useMemo(() => expenses.filter((expense) => {
    const text = `${expense.merchant} ${categoryLabels[expense.category]} ${petNames.get(expense.pet_id ?? -1) ?? "Household"} ${expense.description}`.toLowerCase();
    return text.includes(search.toLowerCase());
  }), [expenses, petNames, search]);
  const monthTotal = Number(summary?.total_amount ?? 0);
  const categoryTotals = summary?.category_totals ?? [];
  const monthLabel = new Date(`${selectedMonth}-01T12:00:00`).toLocaleDateString("en-CA", { month: "long", year: "numeric" });
  const chartGradient = categoryTotals.length && monthTotal > 0
    ? `conic-gradient(${categoryTotals.reduce<{ stops: string[]; total: number }>((state, item) => { const start = state.total; const end = start + (Number(item.amount) / monthTotal) * 100; state.stops.push(`${categoryColors[item.category]} ${start}% ${end}%`); state.total = end; return state; }, { stops: [], total: 0 }).stops.join(", ")})`
    : "conic-gradient(#E7EEE7 0% 100%)";

  const saveExpense = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const numericAmount = Number(amount);
    if (!merchant.trim()) { setErrorMessage("Add the store or provider name."); return; }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) { setErrorMessage("Enter a valid amount."); return; }
    setErrorMessage("");
    setIsSaving(true);
    try {
      const saved = await createPetSpend({
        spend_date: date,
        category,
        amount: numericAmount,
        idempotency_key: spendingSubmissionKeyRef.current || (spendingSubmissionKeyRef.current = newSpendingSubmissionKey()),
        pet_id: petId ? Number(petId) : null,
        merchant: merchant.trim(),
        description: note.trim(),
      });
      let receiptFailed = false;
      if (receipt) {
        try { await uploadPetSpendReceipt(saved.id, receipt); }
        catch { receiptFailed = true; }
      }
      const recordMonth = date.slice(0, 7);
      setSelectedMonth(recordMonth);
      setMerchant(""); setAmount(""); setNote(""); setReceipt(null); setPetId(""); spendingSubmissionKeyRef.current = "";
      if (fileInputRef.current) fileInputRef.current.value = "";
      setFormOpen(false);
      setSavedMessage(receiptFailed ? "Expense saved. The receipt upload failed, so this record has no attachment." : "Expense saved to your account.");
      if (recordMonth === selectedMonth) await loadSpending();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Could not save this expense.");
    } finally {
      setIsSaving(false);
    }
  };

  const removeReceipt = async (spendId: number) => {
    if (!window.confirm("Delete this receipt image? The spending record will stay in your history.")) return;
    setErrorMessage("");
    try {
      await deletePetSpendReceipt(spendId);
      setExpenses((current) => current.map((expense) => expense.id === spendId ? { ...expense, receipt_url: null } : expense));
      setSavedMessage("Receipt image deleted. The spending record was kept.");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Could not delete this receipt image.");
    }
  };

  return (
    <div className="pet-care-theme flex min-h-full w-full flex-col">
      <AccountContentContainer className="flex-1 px-5 pb-8 sm:px-6 sm:pb-10">
        <div className="mb-5 flex flex-col gap-3 sm:mb-7 sm:flex-row sm:items-end sm:justify-between"><div><p className="mb-2 flex items-center gap-2 font-comfortaa text-xs font-bold uppercase tracking-[0.13em] text-[#4E8060]"><Receipt className="size-4" aria-hidden="true" /> Household record</p><h1 className="font-['Comfortaa:Bold',sans-serif] text-2xl font-bold text-[#315B42] sm:text-[30px]">Pet Spending</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[#66796A]">Keep pet-related purchases together, including food, medical, grooming, and supplies.</p></div><button type="button" onClick={() => { if (formOpen) spendingSubmissionKeyRef.current = ""; else spendingSubmissionKeyRef.current = newSpendingSubmissionKey(); setFormOpen((open) => !open); }} className="inline-flex items-center justify-center gap-2 self-start rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#315F42] sm:self-auto"><Plus className="size-4" aria-hidden="true" /> Add expense</button></div>

        <div className="mb-5 rounded-xl border border-[#D8E8D9] bg-[#F7FBF7] px-4 py-3 text-sm leading-6 text-[#58715D]">Household-level spending: receipts can include more than one pet. Pet assignment is optional and can be left blank.</div>
        {savedMessage && <div role="status" className="mb-4 rounded-lg border border-[#D8E8D9] bg-white px-3 py-2 text-sm text-[#4F7156]">{savedMessage}</div>}
        {errorMessage && <div role="alert" className="mb-4 rounded-lg bg-[#FFF5F1] px-3 py-2 text-sm text-[#9B4E35]">{errorMessage}</div>}

        <section className="mb-5 rounded-2xl border border-[#D8E8D9] bg-white p-4 shadow-sm sm:p-5" aria-labelledby="monthly-breakdown-title"><div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-semibold text-[#69806D]">Monthly overview</p><h2 id="monthly-breakdown-title" className="mt-1 font-comfortaa text-lg font-bold text-[#315B42]">Spending breakdown</h2></div><label className="text-xs font-semibold text-[#58715D]">Month<input type="month" value={selectedMonth} onChange={(event) => setSelectedMonth(event.target.value || currentMonth())} className="ml-2 rounded-lg border border-[#D8E8D9] bg-white px-3 py-2 text-sm text-[#3D5142]" /></label></div>
          <div className="grid items-center gap-6 md:grid-cols-[minmax(210px,.75fr)_minmax(0,1fr)]"><div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center"><div role="img" aria-label={`${monthLabel} pet spending total ${currency(monthTotal)} by category`} className="relative size-48 shrink-0 rounded-full" style={{ background: chartGradient }}><div className="absolute inset-[20%] flex flex-col items-center justify-center rounded-full bg-white text-center"><span className="text-[10px] font-semibold uppercase tracking-wide text-[#69806D]">{monthLabel}</span><strong className="mt-1 font-comfortaa text-xl text-[#315B42]">{currency(monthTotal)}</strong><span className="text-[10px] text-[#718174]">{expenses.length} records</span></div></div></div><div className="grid gap-2 sm:grid-cols-2">{categoryTotals.map((item) => <div key={item.category} className="flex items-center gap-2 rounded-lg bg-[#F8FBF8] px-3 py-2"><span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: categoryColors[item.category] }} aria-hidden="true" /><span className="min-w-0 flex-1 text-xs font-semibold text-[#58715D]">{categoryLabels[item.category]}</span><span className="text-xs tabular-nums text-[#718174]">{monthTotal ? Math.round((Number(item.amount) / monthTotal) * 100) : 0}%</span><strong className="text-sm tabular-nums text-[#315B42]">{currency(item.amount)}</strong></div>)}{categoryTotals.length === 0 && <p className="text-sm text-[#718174]">{isLoading ? "Loading spending records…" : "No spending recorded for this month yet."}</p>}</div></div>
          <div className="mt-4 grid gap-3 border-t border-[#E8F0E8] pt-4 sm:grid-cols-2"><article><p className="text-xs font-semibold text-[#69806D]">Household records</p><p className="mt-1 text-sm text-[#526B57]">{expenses.length} purchases in {monthLabel}</p></article><article><p className="text-xs font-semibold text-[#69806D]">Pet profiles</p><p className="mt-1 text-sm text-[#526B57]">{pets.length} linked · pet assignment is optional</p></article></div>
        </section>

        {formOpen && <form onSubmit={saveExpense} className="mb-5 rounded-2xl border border-[#CFE0D0] bg-white p-4 shadow-sm sm:p-5"><div className="mb-4 flex items-center justify-between gap-3"><div><h2 className="font-comfortaa text-base font-bold text-[#315B42]">Add a pet expense</h2><p className="mt-1 text-xs text-[#718174]">Enter the amount and details; attach an optional receipt image.</p></div><button type="button" onClick={() => { spendingSubmissionKeyRef.current = ""; setFormOpen(false); }} aria-label="Close expense form" className="rounded-full p-2 text-[#748579] hover:bg-[#F2F8F2]"><X className="size-4" /></button></div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"><label className="text-xs font-semibold text-[#58715D]">Store or provider<input required value={merchant} onChange={(event) => setMerchant(event.target.value)} placeholder="e.g. local pet shop" className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal text-[#3D5142] outline-none focus:border-[#77A581]" /></label><label className="text-xs font-semibold text-[#58715D]">Amount<input required min="0.01" step="0.01" type="number" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="$0.00" className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal text-[#3D5142] outline-none focus:border-[#77A581]" /></label><label className="text-xs font-semibold text-[#58715D]">Category<select value={category} onChange={(event) => setCategory(event.target.value as PetSpendingCategory)} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] bg-white px-3 py-2.5 text-sm font-normal text-[#3D5142]"><option value="supplies">Supplies</option><option value="food">Food & treats</option><option value="medical">Medical</option><option value="grooming">Grooming</option><option value="daycare_training">Daycare & training</option><option value="other">Other</option></select></label><label className="text-xs font-semibold text-[#58715D]">Purchase date<input required type="date" value={date} onChange={(event) => setDate(event.target.value)} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal text-[#3D5142]" /></label><label className="text-xs font-semibold text-[#58715D]">Pet (optional)<select value={petId} onChange={(event) => setPetId(event.target.value)} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] bg-white px-3 py-2.5 text-sm font-normal text-[#3D5142]"><option value="">Household / multiple pets</option>{pets.map((pet) => <option key={pet.id} value={pet.id}>{pet.name}</option>)}</select></label><label className="text-xs font-semibold text-[#58715D]">Short note<input value={note} onChange={(event) => setNote(event.target.value)} placeholder="What was this for?" className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal text-[#3D5142]" /></label></div>
          <div className="mt-4 flex flex-wrap items-center gap-3"><input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="sr-only" onChange={(event) => setReceipt(event.target.files?.[0] ?? null)} aria-label="Choose a receipt photo" /><button type="button" onClick={() => fileInputRef.current?.click()} className="inline-flex items-center gap-2 rounded-lg border border-[#CFE0D0] bg-[#F7FBF7] px-3 py-2 text-sm font-semibold text-[#3F7652] hover:bg-[#EEF6EE]"><Camera className="size-4" aria-hidden="true" /> Add receipt photo</button>{receipt && <span className="text-xs text-[#5C715F]">{receipt.name}</span>}<button disabled={isSaving} type="submit" className="ml-auto inline-flex items-center gap-2 rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#315F42] disabled:cursor-wait disabled:opacity-60">{isSaving ? "Saving…" : "Save expense"}</button></div>
        </form>}

        <section className="rounded-2xl border border-[#D8E8D9] bg-white p-4 shadow-sm sm:p-5"><div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="font-comfortaa text-base font-bold text-[#315B42]">Spending history</h2><p className="mt-1 text-xs text-[#718174]">A household list, with an optional pet tag for single-pet purchases.</p></div><label className="relative block sm:w-64"><span className="sr-only">Search spending history</span><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#829184]" aria-hidden="true" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search purchases" className="w-full rounded-lg border border-[#D8E8D9] py-2 pl-9 pr-3 text-sm text-[#3D5142] outline-none focus:border-[#77A581]" /></label></div>
          {isLoading ? <div className="rounded-xl bg-[#F7FBF7] p-8 text-center text-sm text-[#718174]">Loading spending history…</div> : <div className="space-y-2">{filteredExpenses.map((expense) => <article key={expense.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-[#E7EEE7] p-3 sm:p-4"><span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#F2F8F2] text-[#4E8060]"><Receipt className="size-5" aria-hidden="true" /></span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-x-2 gap-y-1"><h3 className="text-sm font-bold text-[#385A42]">{expense.merchant || categoryLabels[expense.category]}</h3><span className="rounded-full bg-[#F1F8F1] px-2 py-0.5 text-[10px] font-semibold text-[#5C765F]">{categoryLabels[expense.category]}</span></div><p className="mt-1 text-xs text-[#718174]">{new Date(`${expense.spend_date}T12:00:00`).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" })}{expense.pet_id ? ` · ${petNames.get(expense.pet_id) ?? "Pet"}` : " · Household"}{expense.description ? ` · ${expense.description}` : ""}</p>{expense.receipt_url && <div className="mt-1 flex items-center gap-2"><p className="text-[11px] font-semibold text-[#58715D]">Receipt attached</p><button type="button" onClick={() => void removeReceipt(expense.id)} aria-label="Delete receipt image" title="Delete receipt image" className="rounded p-1 text-[#8B5D50] hover:bg-[#FFF5F1]"><Trash2 className="size-3.5" aria-hidden="true" /></button></div>}</div><strong className="ml-auto font-comfortaa text-base text-[#315B42]">{currency(expense.amount)}</strong></article>)}{filteredExpenses.length === 0 && <div className="rounded-xl bg-[#F7FBF7] p-8 text-center text-sm text-[#718174]">{expenses.length ? "No matching expenses. Try a different search." : "No spending recorded for this month yet."}</div>}</div>}
        </section>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E1EAE1] bg-white px-4 py-3"><p className="flex items-center gap-2 text-xs leading-5 text-[#687B6C]"><PawPrint className="size-4 shrink-0 text-[#5F8A67]" aria-hidden="true" />Pet medical and grooming reports live in each pet’s Care History.</p><Link to="/account/reports" className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-[#3F7652]">Care History <ArrowRight className="size-4" aria-hidden="true" /></Link></div>
      </AccountContentContainer>
    </div>
  );
}
