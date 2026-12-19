import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { AlertTriangle, Bell, Check, Package, Plus, Trash2, X } from "lucide-react";
import { Link } from "react-router-dom";
import { useAccountStore } from "@/components/account/accountStore";
import AccountContentContainer from "@/components/layout/AccountContentContainer";
import { archivePetSupplyItem, createPetSupplyItem, getPetSupplyItems, updatePetSupplyItem, type PetSupplyCategory, type PetSupplyItemIn, type PetSupplyItemOut } from "@/lib/api";

const categories: Array<{ value: PetSupplyCategory; label: string }> = [
  { value: "food", label: "Food & treats" },
  { value: "medication", label: "Medication" },
  { value: "supplies", label: "Care supplies" },
];

const emptyForm: PetSupplyItemIn = {
  name: "",
  category: "food",
  quantity: 0,
  unit: "bags",
  low_stock_at: 1,
  pet_id: null,
  remind_when_low: true,
};

export default function PetSupplies() {
  const { pets, fetchPets } = useAccountStore();
  const [items, setItems] = useState<PetSupplyItemOut[]>([]);
  const [form, setForm] = useState<PetSupplyItemIn>(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setItems(await getPetSupplyItems());
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load your supply list.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void fetchPets(); }, [fetchPets]);
  useEffect(() => { void loadItems(); }, [loadItems]);

  const lowItems = useMemo(() => items.filter((item) => item.is_low), [items]);
  const openNewForm = () => {
    setEditingId(null);
    setForm({ ...emptyForm, pet_id: null });
    setError("");
    setNotice("");
    setFormOpen(true);
  };
  const editItem = (item: PetSupplyItemOut) => {
    setEditingId(item.id);
    setForm({
      name: item.name,
      category: item.category,
      quantity: Number(item.quantity),
      unit: item.unit,
      low_stock_at: Number(item.low_stock_at),
      pet_id: item.pet_id,
      remind_when_low: item.remind_when_low,
    });
    setError("");
    setNotice("");
    setFormOpen(true);
  };

  const saveItem = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const payload = { ...form, name: form.name.trim(), unit: form.unit.trim() };
    if (!payload.name || !payload.unit || !Number.isFinite(payload.quantity) || payload.quantity < 0 || !Number.isFinite(payload.low_stock_at) || payload.low_stock_at < 0) {
      setError("Add a name, unit, and valid non-negative quantity and low-stock amount.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      if (editingId) await updatePetSupplyItem(editingId, payload);
      else await createPetSupplyItem(payload);
      await loadItems();
      setFormOpen(false);
      setNotice(editingId ? "Supply details updated." : "Supply added to your list.");
      setEditingId(null);
      setForm({ ...emptyForm });
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save this supply.");
    } finally {
      setSaving(false);
    }
  };

  const removeItem = async (item: PetSupplyItemOut) => {
    setError("");
    try {
      await archivePetSupplyItem(item.id);
      setItems((current) => current.filter((entry) => entry.id !== item.id));
      setNotice(`${item.name} removed from your supply list.`);
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : "Could not remove this supply.");
    }
  };

  return (
    <div className="pet-care-theme flex min-h-full w-full flex-col">
      <AccountContentContainer className="flex-1 px-5 pb-8 sm:px-6 sm:pb-10">
        <header className="mb-5 flex flex-col gap-3 sm:mb-7 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-2 flex items-center gap-2 font-comfortaa text-xs font-bold uppercase tracking-[0.13em] text-[#4E8060]"><Package className="size-4" aria-hidden="true" /> Food, medication & care items</p>
            <h1 className="font-['Comfortaa:Bold',sans-serif] text-2xl font-bold text-[#315B42] sm:text-[30px]">Pet Supplies</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#66796A]">Keep a simple stock note and choose when you want a reminder. This is a household list; it does not track purchases automatically.</p>
          </div>
          <button type="button" onClick={openNewForm} className="inline-flex items-center justify-center gap-2 self-start rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#315F42] sm:self-auto"><Plus className="size-4" aria-hidden="true" /> Add an item</button>
        </header>

        <div className="mb-5 flex items-start gap-3 rounded-xl border border-[#D8E8D9] bg-[#F7FBF7] px-4 py-3 text-sm leading-6 text-[#58715D]"><Bell className="mt-0.5 size-4 shrink-0 text-[#4E8060]" aria-hidden="true" /><p>When enabled, low-stock reminders appear in Updates once a week. Set the remaining amount and threshold yourself; Mutopia does not infer stock from receipts.</p></div>
        {notice && <div role="status" className="mb-4 flex items-center gap-2 rounded-lg border border-[#D8E8D9] bg-white px-3 py-2 text-sm text-[#4F7156]"><Check className="size-4" aria-hidden="true" />{notice}</div>}
        {error && !formOpen && <div role="alert" className="mb-4 rounded-lg bg-[#FFF5F1] px-3 py-2 text-sm text-[#9B4E35]">{error}</div>}

        {formOpen && <form onSubmit={saveItem} className="mb-5 rounded-2xl border border-[#CFE0D0] bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-3"><div><h2 className="font-comfortaa text-base font-bold text-[#315B42]">{editingId ? "Update supply" : "Add a supply"}</h2><p className="mt-1 text-xs text-[#718174]">You can change the amount whenever you restock or use an item.</p></div><button type="button" onClick={() => setFormOpen(false)} aria-label="Close supply form" className="rounded-full p-2 text-[#748579] hover:bg-[#F2F8F2]"><X className="size-4" /></button></div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="text-xs font-semibold text-[#58715D]">Item name<input required maxLength={120} value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} placeholder="e.g. kibble" className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal text-[#3D5142]" /></label>
            <label className="text-xs font-semibold text-[#58715D]">Category<select value={form.category} onChange={(event) => setForm((current) => ({ ...current, category: event.target.value as PetSupplyCategory }))} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] bg-white px-3 py-2.5 text-sm font-normal text-[#3D5142]">{categories.map((category) => <option key={category.value} value={category.value}>{category.label}</option>)}</select></label>
            <label className="text-xs font-semibold text-[#58715D]">For pet (optional)<select value={form.pet_id ?? ""} onChange={(event) => setForm((current) => ({ ...current, pet_id: event.target.value ? Number(event.target.value) : null }))} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] bg-white px-3 py-2.5 text-sm font-normal text-[#3D5142]"><option value="">Household / shared</option>{pets.map((pet) => <option key={pet.id} value={pet.id}>{pet.name}</option>)}</select></label>
            <label className="text-xs font-semibold text-[#58715D]">Amount left<input required type="number" min="0" step="0.01" value={form.quantity} onChange={(event) => setForm((current) => ({ ...current, quantity: Number(event.target.value) }))} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal text-[#3D5142]" /></label>
            <label className="text-xs font-semibold text-[#58715D]">Unit<input required maxLength={24} value={form.unit} onChange={(event) => setForm((current) => ({ ...current, unit: event.target.value }))} placeholder="bags, cans, tablets" className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal text-[#3D5142]" /></label>
            <label className="text-xs font-semibold text-[#58715D]">Remind me when at or below<input required type="number" min="0" step="0.01" value={form.low_stock_at} onChange={(event) => setForm((current) => ({ ...current, low_stock_at: Number(event.target.value) }))} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal text-[#3D5142]" /></label>
          </div>
          <label className="mt-4 inline-flex items-center gap-2 text-sm text-[#526B57]"><input type="checkbox" checked={form.remind_when_low} onChange={(event) => setForm((current) => ({ ...current, remind_when_low: event.target.checked }))} className="size-4 accent-[#3F7652]" />Send a weekly low-stock reminder</label>
          {error && <p role="alert" className="mt-3 rounded-lg bg-[#FFF5F1] px-3 py-2 text-sm text-[#9B4E35]">{error}</p>}
          <div className="mt-4 flex justify-end gap-2"><button type="button" onClick={() => setFormOpen(false)} className="rounded-lg border border-[#D8E8D9] px-4 py-2.5 text-sm font-semibold text-[#58715D]">Cancel</button><button disabled={saving} type="submit" className="rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">{saving ? "Saving…" : editingId ? "Save changes" : "Add to list"}</button></div>
        </form>}

        {lowItems.length > 0 && <section className="mb-5 rounded-2xl border border-[#E9D4A7] bg-[#FFF9EB] p-4"><div className="flex items-start gap-3"><AlertTriangle className="mt-0.5 size-5 shrink-0 text-[#A66A19]" aria-hidden="true" /><div><h2 className="text-sm font-bold text-[#76511F]">Running low</h2><p className="mt-1 text-xs leading-5 text-[#80683F]">{lowItems.map((item) => `${item.name} (${item.quantity} ${item.unit})`).join(" · ")}</p></div></div></section>}

        <section className="rounded-2xl border border-[#D8E8D9] bg-white p-4 shadow-sm sm:p-5"><div className="mb-4"><h2 className="font-comfortaa text-base font-bold text-[#315B42]">Your supply list</h2><p className="mt-1 text-xs text-[#718174]">Stock levels belong to your household and are private to your account.</p></div>
          {loading ? <p className="rounded-xl bg-[#F7FBF7] p-8 text-center text-sm text-[#718174]">Loading supplies…</p> : items.length ? <div className="space-y-2">{items.map((item) => <article key={item.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-[#E7EEE7] p-3 sm:p-4"><span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${item.is_low ? "bg-[#FFF2D8] text-[#A66A19]" : "bg-[#F2F8F2] text-[#4E8060]"}`}><Package className="size-5" aria-hidden="true" /></span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-bold text-[#385A42]">{item.name}</h3><span className="rounded-full bg-[#F1F8F1] px-2 py-0.5 text-[10px] font-semibold text-[#5C765F]">{categories.find((category) => category.value === item.category)?.label ?? item.category}</span>{item.is_low && <span className="rounded-full bg-[#FFF2D8] px-2 py-0.5 text-[10px] font-semibold text-[#8C5D19]">Low</span>}</div><p className="mt-1 text-xs text-[#718174]">{item.quantity} {item.unit} left · reminder at {item.low_stock_at} {item.unit}{item.pet_name ? ` · ${item.pet_name}` : " · Household"}{item.remind_when_low ? " · weekly reminder on" : " · reminders off"}</p></div><button type="button" onClick={() => editItem(item)} className="rounded-lg border border-[#CFE0D0] px-3 py-2 text-xs font-semibold text-[#3F7652] hover:bg-[#F7FBF7]">Update</button><button type="button" onClick={() => void removeItem(item)} aria-label={`Remove ${item.name}`} className="flex size-9 items-center justify-center rounded-lg text-[#8B6B60] hover:bg-[#FFF5F1]"><Trash2 className="size-4" aria-hidden="true" /></button></article>)}</div> : <div className="rounded-xl bg-[#F7FBF7] p-8 text-center"><Package className="mx-auto size-7 text-[#6B9573]" aria-hidden="true" /><p className="mt-2 text-sm font-semibold text-[#526B57]">Your list is empty.</p><p className="mt-1 text-xs text-[#718174]">Add food, medication, or a care item to keep an eye on stock.</p><button type="button" onClick={openNewForm} className="mt-4 rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white">Add an item</button></div>}
        </section>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E1EAE1] bg-white px-4 py-3"><p className="text-xs leading-5 text-[#687B6C]">Need to log a purchase? Pet Companion can start a receipt or expense record.</p><Link to="/account/companion?scenario=spending" className="text-sm font-bold text-[#3F7652]">Open Pet Companion</Link></div>
      </AccountContentContainer>
    </div>
  );
}
