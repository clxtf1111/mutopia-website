import { useNavigate } from "react-router-dom";
import { OrangeButton } from "@/components/common";

export default function StoreVisitComplete() {
  const navigate = useNavigate();

  return (
    <main className="mx-auto flex min-h-[60vh] w-full max-w-[620px] flex-col items-center justify-center gap-5 px-4 py-10 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#E4F1E2] text-[28px] font-semibold text-[#548454]" aria-hidden="true">✓</div>
      <div className="flex flex-col gap-2">
        <h1 className="font-comfortaa text-[24px] font-bold text-[#4a3c2a]">Grooming report submitted</h1>
        <p className="text-[14px] leading-6 text-[#64748B]">
          The report and inspection photos have been saved to the pet’s Mutopia record. The salon can close this page; no account is needed.
        </p>
        <p className="text-[13px] text-[#64748B]">The pet owner can find the report under My Pets.</p>
      </div>
      <OrangeButton onClick={() => navigate("/")}>Done</OrangeButton>
    </main>
  );
}
