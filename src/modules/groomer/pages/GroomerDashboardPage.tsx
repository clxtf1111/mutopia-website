import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import IdentitySwitchAction from "@/components/account/IdentitySwitchAction";
import {
  CommonCheckbox,
  CustomInput,
  CustomRadio,
  CustomSelect,
  CustomSelectItem,
  CustomTextarea,
  OrangeButton,
  AccordionChevron,
  AccordionPanel,
  type FileUploadItem,
} from "@/components/common";
import { Icon } from "@/components/common/Icon";
import { Spinner } from "@/components/common/Spinner";
import AccountContentContainer from "@/components/layout/AccountContentContainer";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { useIsMobile } from "@/components/ui/use-mobile";
import { cn } from "@/components/ui/utils";
import {
  BookingRequestInteraction,
  type BookingRequestDecisionTimeOption,
} from "@/modules/groomer/components/BookingRequestContent";
import {
  CancelAppointmentModal,
  type CancelAppointmentFormData,
} from "@/modules/groomer/components/CancelAppointmentModal";
import { GroomerUpNextCard } from "@/modules/groomer/components/GroomerUpNextCard";
import { CheckInObservationPhotoTab } from "@/modules/groomer/components/CheckInObservationPhotoTab";
import {
  useGroomerDashboardStore,
  type DashboardAppointment,
  type DashboardAmountLine,
  type DashboardGoal,
  type PendingCheckUpSummary,
} from "@/modules/groomer/groomerStore";
import { shouldShowStartTravel } from "@/modules/groomer/utils/time";
import {
  decideGroomerInvitation,
  deleteCheckInObservationPhoto,
  getAddOns,
  getCheckInObservation,
  replyGroomerReview,
  saveCheckInObservation,
  submitGroomerCheckUpCheckout,
  uploadCheckInObservationPhoto,
  type AddOnOut,
  type TerminateServiceIn,
} from "@/lib/api";
import { HttpError } from "@/lib/http";
import { toast } from "sonner";
import { StarIcon, XIcon } from "lucide-react";
import { PageLoadingCard } from "@/modules/groomer/components/PageLoadingCard";
import { EstimationPriceSummary } from "@/components/booking/EstimationPriceSummary";

type BookingRequest = DashboardAppointment;
type CheckUpTab = "photo" | "weight" | "add-ons" | "personalization";
type BookingRequestSuccessAlertKind = "confirm" | "propose";
type TerminateServiceResolution = "owner_approved" | "mutopia_intervention";

const PERSONALIZATION_FIELDS = [
  { key: "senior_pets", label: "Senior pets" },
  { key: "hard_to_handle", label: "Hard to handle" },
  { key: "severely_matted", label: "Severely matted" },
  { key: "parking", label: "Parking" },
  { key: "others", label: "Others" },
] as const;

const dashboardWhiteButtonClass =
  "mt-4 flex h-12 w-full cursor-pointer items-center justify-center gap-3 rounded-full bg-white font-comfortaa text-[16px] font-bold leading-6 text-[#4A2C55] shadow-[0px_4px_8px_rgba(0,0,0,0.14)] transition-colors transition-transform hover:bg-[#F8F5FA] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70";

function normalizeStatus(status?: string): string {
  return (status ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}

function AppointmentSummaryCard({
  appointment,
  showStartTravel,
  isStartingTravel,
  onViewHealthDetails,
  onStartTravel,
}: {
  appointment: DashboardAppointment;
  showStartTravel: boolean;
  isStartingTravel: boolean;
  onViewHealthDetails: () => void;
  onStartTravel: () => void;
}) {
  return (
    <GroomerUpNextCard
      appointment={appointment}
      showDuration
      onPetNameClick={onViewHealthDetails}
      footer={
        <>
          {showStartTravel ? (
            <button
              type="button"
              onClick={onStartTravel}
              disabled={isStartingTravel}
              className="flex h-[38px] w-full items-center justify-center rounded-full bg-[linear-gradient(180deg,#F7A01B_0%,#F08A12_100%)] font-comfortaa text-[14px] font-bold leading-[21px] text-white shadow-[0px_10px_18px_rgba(240,138,18,0.28)] transition-transform active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isStartingTravel ? (
                <Spinner size="small" color="white" />
              ) : (
                "Start Travel"
              )}
            </button>
          ) : null}
        </>
      }
    />
  );
}

function TravelMapCard({
  appointment,
  isCheckingIn,
  isCancelingTravel,
  onCheckIn,
  onCancelTravel,
}: {
  appointment: DashboardAppointment;
  isCheckingIn: boolean;
  isCancelingTravel: boolean;
  onCheckIn: () => void;
  onCancelTravel: () => void;
}) {
  const isCheckedIn = normalizeStatus(appointment.status) === "checked_in";

  return (
    <article className="rounded-[16px] bg-white px-5 py-5 shadow-[0px_4px_14px_rgba(0,0,0,0.1)]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-comfortaa text-[11px] leading-[16.5px] tracking-[0.5px] text-[#A07D72]">
            UP NEXT
          </p>
          <h2 className="mt-1 font-comfortaa text-[20px] leading-[30px] text-[#4A2C55]">
            Check In
          </h2>
        </div>
        <div className="rounded-[12px] bg-[#DBEAFE] px-3.5 py-[7px]">
          <span className="font-comfortaa text-[14px] font-bold leading-[21px] text-[#5B7FE8]">
            {appointment.time}
          </span>
        </div>
      </div>

      <div className="mt-4 rounded-[14px] bg-[#FAF8F4] px-3 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <img
            src={appointment.avatarUrl}
            alt={appointment.petName}
            className="size-[56px] rounded-full object-cover"
          />
          <div className="min-w-0">
            <p className="font-comfortaa text-[16px] font-bold leading-6 text-[#4A2C55]">
              {appointment.petName}
            </p>
            <p className="font-comfortaa text-[12px] leading-[18px] text-[#8B6357]">
              {appointment.breed}
            </p>
            <p className="font-comfortaa text-[11px] leading-[16.5px] text-[#15A34A]">
              <span aria-hidden="true">• </span>
              Owner: {appointment.owner}
            </p>
          </div>
        </div>
      </div>

      <div className="relative mt-4 h-[145px] overflow-hidden rounded-[12px] bg-[#E8EFE5]">
        <div className="absolute inset-0 opacity-75 [background-image:linear-gradient(0deg,rgba(255,255,255,0.72)_2px,transparent_2px),linear-gradient(90deg,rgba(255,255,255,0.72)_2px,transparent_2px)] [background-size:24px_24px]" />
        <div className="absolute left-[-28px] top-[50px] h-[20px] w-[210px] rotate-[2deg] bg-white/80" />
        <div className="absolute right-[-20px] top-[64px] h-[20px] w-[190px] rotate-[-1deg] bg-white/80" />
        <div className="absolute left-[126px] top-[-20px] h-[190px] w-[70px] bg-white/80" />
        <div className="absolute left-[118px] top-[13px] size-[104px] rounded-full bg-[#D99A36]/22" />
        <div className="absolute left-[153px] top-[48px] flex size-9 items-center justify-center rounded-full bg-[#F08A12] text-white shadow-[0px_8px_16px_rgba(240,138,18,0.25)]">
          <Icon name="location" className="size-5" aria-hidden="true" />
        </div>
      </div>

      <div className="mt-4 space-y-3">
        <div className="flex items-start gap-2.5">
          <Icon
            name="location"
            className="mt-[2px] size-4 text-[#F08A12]"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="font-comfortaa text-[11px] leading-[16.5px] text-[#A07D72]">
              ADDRESS
            </p>
            <p className="mt-0.5 font-comfortaa text-[14px] leading-[21px] text-[#F08A12] underline underline-offset-[2px]">
              {appointment.address}
            </p>
          </div>
        </div>
        {appointment.phone ? (
          <div className="flex items-center gap-2.5">
            <Icon
              name="phone"
              className="size-4 text-[#F08A12]"
              aria-hidden="true"
            />
            <p className="font-comfortaa text-[13px] leading-[19.5px] text-[#4A5565] underline underline-offset-[2px]">
              {appointment.phone}
            </p>
          </div>
        ) : null}
      </div>

      <div className="mt-4 rounded-[10px] border border-[#BBD3FF] bg-[#EEF6FF] px-3 py-3 text-center">
        <p className="font-comfortaa text-[12px] leading-[18px] text-[#2F5FD4]">
          Are you arrived? Ready to start grooming?
        </p>
      </div>

      <div className="mt-4">
        <button
          type="button"
          onClick={onCheckIn}
          disabled={isCheckingIn || isCancelingTravel || isCheckedIn}
          className="flex h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#3B82F6] font-comfortaa text-[16px] font-bold leading-6 text-white shadow-[0px_10px_18px_rgba(59,130,246,0.28)] transition-transform active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isCheckingIn ? (
            <Spinner size="small" color="white" />
          ) : (
            <>
              <Icon name="target" className="size-5" aria-hidden="true" />
              {isCheckedIn ? "Checked in" : "I'm arrived"}
            </>
          )}
        </button>
        <button
          type="button"
          onClick={onCancelTravel}
          disabled={isCheckingIn || isCancelingTravel || isCheckedIn}
          className="mt-4 flex w-full items-center justify-center font-comfortaa text-[13px] leading-[19.5px] text-[#8B6357] underline underline-offset-[3px] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isCancelingTravel ? (
            <Spinner size="small" color="#8B6357" />
          ) : (
            "Cancel appointment"
          )}
        </button>
      </div>
    </article>
  );
}

function getStartServiceLabel(service: string): string {
  return service.toLowerCase().includes("bath")
    ? "Start bathing"
    : "Start grooming";
}

function getInProgressTitle(service: string, petName: string): string {
  return `${service.toLowerCase().includes("bath") ? "Bathing" : "Grooming"} ${petName}`;
}

function getCompactDurationLabel(duration: string): string {
  const minutes = duration.match(/(\d+)\s*(?:min|minute)/i)?.[1];
  return minutes
    ? `${minutes} min`
    : duration.replace(/^Est\. duration:\s*/i, "");
}

function CurrentJobCard({
  appointment,
  isStartingGrooming,
  onCheckUp,
  onStartGrooming,
}: {
  appointment: DashboardAppointment;
  isStartingGrooming: boolean;
  onCheckUp: () => void;
  onStartGrooming: () => void;
}) {
  const needsCheckUp = !appointment.hasCheckUp;

  return (
    <article className="rounded-[16px] bg-white p-5 shadow-[0px_4px_6px_rgba(0,0,0,0.08)]">
      <div>
        <p className="font-comfortaa text-[12px] leading-[18px] text-[#8B6357]">
          {needsCheckUp ? "UP NEXT" : "CURRENT JOB"}
        </p>
        <h2 className="mt-1 font-comfortaa text-[20px] font-bold leading-[30px] text-[#4A2C55]">
          {needsCheckUp ? "Check up" : `Checking ${appointment.petName}`}
        </h2>
      </div>

      <div className="mt-4 rounded-[12px] bg-[#FAF9F7] px-3 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <img
            src={appointment.avatarUrl}
            alt={appointment.petName}
            className="size-14 rounded-full object-cover"
          />
          <div className="min-w-0">
            <p className="truncate font-comfortaa text-[16px] leading-6 text-[#4A2C55]">
              {appointment.petName}
            </p>
            <p className="truncate font-comfortaa text-[13px] leading-[19.5px] text-[#8B6357]">
              {appointment.breed}
            </p>
            <p className="truncate font-comfortaa text-[11px] leading-[16.5px] text-[#00A63E]">
              <span aria-hidden="true">• </span>
              Owner: {appointment.owner}
            </p>
          </div>
        </div>
      </div>

      {needsCheckUp ? (
        <button
          type="button"
          onClick={onCheckUp}
          className="mt-4 flex h-12 w-full items-center justify-center gap-3 rounded-full bg-[#6B82E9] font-comfortaa text-[16px] leading-6 text-white shadow-[0px_4px_8px_rgba(73,91,179,0.28)] transition-transform active:scale-[0.99]"
        >
          <Icon name="target" className="size-5" aria-hidden="true" />
          Check up {appointment.petName}
        </button>
      ) : ["checked_in", "checkup_adjustment_pending"].includes(
          normalizeStatus(appointment.status)
        ) ? (
        <button
          type="button"
          onClick={onStartGrooming}
          disabled={
            isStartingGrooming ||
            normalizeStatus(appointment.status) === "checkup_adjustment_pending"
          }
          className="mt-4 flex h-12 w-full items-center justify-center gap-3 rounded-full bg-[#3B82F6] font-comfortaa text-[16px] font-bold leading-6 text-white shadow-[0px_4px_6px_rgba(59,130,246,0.30)] transition-transform active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isStartingGrooming ? (
            <Spinner size="small" color="white" />
          ) : (
            <>
              <Icon name="target" className="size-5" aria-hidden="true" />
              {getStartServiceLabel(appointment.service)}
            </>
          )}
        </button>
      ) : null}
    </article>
  );
}

function InProgressJobCard({
  appointment,
  isCompletingService,
  onCompleteService,
  onTerminateService,
}: {
  appointment: DashboardAppointment;
  isCompletingService: boolean;
  onCompleteService: () => void;
  onTerminateService: () => void;
}) {
  return (
    <article className="rounded-[16px] bg-[linear-gradient(180deg,#743782_0%,#8A527C_55%,#9A7658_100%)] p-5 shadow-[0px_4px_14px_rgba(0,0,0,0.12)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-comfortaa text-[12px] leading-[18px] text-white/70">
            IN PROGRESS
          </p>
          <h2 className="mt-1 truncate font-comfortaa text-[20px] leading-[30px] text-white">
            {getInProgressTitle(appointment.service, appointment.petName)}
          </h2>
        </div>
        <div className="shrink-0 rounded-[12px] bg-white/18 px-4 py-2">
          <span className="font-comfortaa text-[20px] font-bold leading-[27px] text-white">
            {getCompactDurationLabel(appointment.duration)}
          </span>
        </div>
      </div>

      <div className="mt-6 rounded-[12px] bg-white/14 px-3 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <img
            src={appointment.avatarUrl}
            alt={appointment.petName}
            className="size-14 rounded-full object-cover"
          />
          <div className="min-w-0">
            <p className="truncate font-comfortaa text-[16px] font-bold leading-6 text-white">
              {appointment.petName}
            </p>
            <p className="truncate font-comfortaa text-[13px] leading-[19.5px] text-white/75">
              {appointment.breed} • {appointment.service}
            </p>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={onCompleteService}
        disabled={isCompletingService}
        className={dashboardWhiteButtonClass}
      >
        {isCompletingService ? (
          <Spinner size="small" color="#4A2C55" />
        ) : (
          <>
            <Icon name="target" className="size-5" aria-hidden="true" />
            Finish grooming
          </>
        )}
      </button>

      <button
        type="button"
        onClick={onTerminateService}
        className="mx-auto mt-5 flex items-center justify-center font-comfortaa text-[13px] leading-[19.5px] text-white underline underline-offset-[3px]"
      >
        Service Terminated
      </button>
    </article>
  );
}

function CompletedServiceCard({
  appointment,
  onFillReport,
  onAddQuickReview,
  isPendingReport = false,
}: {
  appointment: DashboardAppointment;
  onFillReport: () => void;
  onAddQuickReview?: () => void;
  isPendingReport?: boolean;
}) {
  const isHandoverCheckout =
    !isPendingReport &&
    appointment.hasPublishedHealthReport &&
    !appointment.review;

  return (
    <article
      className={cn(
        "rounded-[16px] p-5 shadow-[0px_4px_6px_rgba(74,44,85,0.3)]",
        isPendingReport
          ? "bg-[linear-gradient(180deg,#5C3D6D_0%,#6E4F69_52%,#806354_100%)]"
          : "bg-[linear-gradient(180deg,#633479_0%,#7A4777_52%,#8B6357_100%)]"
      )}
    >
      <div className="min-w-0">
        <p className="font-comfortaa text-[12px] leading-[18px] text-white/70">
          IN PROGRESS
        </p>
        <h2
          className={cn(
            "truncate font-comfortaa text-[20px] leading-[30px] text-white",
            !isPendingReport && "font-bold"
          )}
        >
          {isPendingReport
            ? "Pending report"
            : isHandoverCheckout
              ? "Handover & Checkout"
              : getInProgressTitle(appointment.service, appointment.petName)}
        </h2>
      </div>

      <div className="mt-4 rounded-[12px] bg-white/10 px-3 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <img
            src={appointment.avatarUrl}
            alt={appointment.petName}
            className="size-14 rounded-full object-cover"
          />
          <div className="min-w-0">
            <p
              className={cn(
                "truncate font-comfortaa text-[16px] leading-6 text-white",
                !isPendingReport && "font-bold"
              )}
            >
              {appointment.petName}
            </p>
            <p className="truncate font-comfortaa text-[13px] leading-[19.5px] text-white/70">
              {appointment.breed} • {appointment.service}
            </p>
          </div>
        </div>
      </div>

      {isPendingReport ? null : (
        <div className="mt-4 flex min-h-9 items-center gap-2 rounded-[8px] border border-[#6AA31C] bg-[#F4FFDE] px-4 py-2">
          <span className="flex size-3 shrink-0 items-center justify-center rounded-full bg-[#6AA31C]">
            <Icon
              name="check"
              className="size-2 text-white"
              aria-hidden="true"
            />
          </span>
          <p className="min-w-0 whitespace-normal break-words font-comfortaa text-[12px] font-bold leading-4 text-[#467900]">
            {isHandoverCheckout
              ? "All done. Waiting for client confirmation."
              : "Completed. Waiting for client confirmation"}
          </p>
        </div>
      )}

      {isPendingReport ? (
        <button
          type="button"
          onClick={onFillReport}
          className="mt-4 flex h-12 w-full cursor-pointer items-center justify-center rounded-full bg-[linear-gradient(180deg,#C58B35_0%,#DEA83E_100%)] font-comfortaa text-[16px] leading-6 text-white shadow-[0px_4px_8px_rgba(0,0,0,0.14)] transition-transform hover:brightness-105 active:scale-[0.99]"
        >
          Let's finish AI health report
        </button>
      ) : isHandoverCheckout ? (
        <button
          type="button"
          onClick={onAddQuickReview}
          className="mt-4 flex h-12 w-full cursor-pointer items-center justify-center rounded-full border-2 border-[#FFF7ED] px-7 font-comfortaa text-[16px] font-semibold leading-[17.5px] text-[#FFF7ED] transition-colors hover:bg-white/10"
        >
          Add a quick review
        </button>
      ) : (
        <OrangeButton
          type="button"
          variant="outline"
          fullWidth
          onClick={onFillReport}
          className="mt-4 border-[#FFF7ED]! text-[#FFF7ED]! hover:bg-white/10! active:bg-white/10! focus-visible:bg-white/10! [&_p]:font-semibold [&_p]:text-[#FFF7ED]!"
        >
          {appointment.hasPublishedHealthReport
            ? "View health report"
            : appointment.healthReportPreparationStatus === "preparing"
              ? "Preparing health report"
              : appointment.healthReportPreparationStatus === "failed"
                ? "Report preparation failed"
                : `Fill report for ${appointment.petName}`}
        </OrangeButton>
      )}
    </article>
  );
}

function parseMoneyValue(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value.replace(/[^0-9.-]/g, ""));
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

function formatMoneyValue(value: unknown): string {
  return `$${parseMoneyValue(value).toFixed(2)}`;
}

function ReviewedServiceCard({
  appointment,
  onAddQuickReview,
}: {
  appointment: DashboardAppointment;
  onAddQuickReview: () => void;
}) {
  const review = appointment.review;
  const rating = Math.max(0, Math.min(5, Math.round(review?.rating ?? 0)));
  const tipAmount = parseMoneyValue(review?.tip_amount);
  const hasTip = tipAmount > 0;

  return (
    <article className="rounded-[16px] bg-[linear-gradient(180deg,#C77A24_0%,#D28A2C_100%)] p-5 shadow-[0px_4px_6px_rgba(74,44,85,0.3)]">
      <div className="flex flex-col items-center text-center">
        <div className="flex size-16 items-center justify-center rounded-full bg-white">
          <StarIcon
            className="size-8 fill-[#C77A24] text-[#C77A24]"
            aria-hidden="true"
          />
        </div>
        <h2 className="mt-5 font-comfortaa text-[24px] font-normal leading-9 text-white">
          Service completed!
        </h2>
      </div>

      {hasTip ? (
        <div className="mt-4 rounded-[20px] bg-[#FFF9EE] px-5 py-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="font-comfortaa text-[16px] leading-6 text-[#8B6357]">
                You earned a tip!
              </p>
              <p className="mt-1 font-comfortaa text-[28px] leading-[34px] text-[#C77A24]">
                + {formatMoneyValue(tipAmount)}
              </p>
            </div>
            <span className="text-[40px] leading-[48px]" aria-hidden="true">
              🎉
            </span>
          </div>
        </div>
      ) : null}

      <p className="mt-8 text-center font-comfortaa text-[16px] leading-6 text-white">
        Groomers who leave a review get 2x more
        <br />
        rebookings.
      </p>

      <button
        type="button"
        onClick={onAddQuickReview}
        className="mt-6 flex h-12 w-full items-center justify-center rounded-full border-2 border-white px-7 font-comfortaa text-[16px] font-normal leading-6 text-white transition-colors hover:bg-white/10"
      >
        Add a quick review
      </button>

      <div className="mt-7 rounded-[20px] bg-white/20 p-5">
        <div className="flex min-w-0 items-center gap-3">
          <img
            src={appointment.avatarUrl}
            alt={appointment.petName}
            className="size-12 rounded-full object-cover"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate font-comfortaa text-[14px] font-medium leading-[21px] text-white">
              {appointment.owner || "Client"} rated you
            </p>
            <div
              className="mt-1 flex gap-1"
              aria-label={`${rating} out of 5 stars`}
            >
              {Array.from({ length: 5 }, (_, index) => (
                <StarIcon
                  key={index}
                  className={`size-4 ${index < rating ? "fill-[#FDE047] text-[#FDE047]" : "fill-white/25 text-white/25"}`}
                  aria-hidden="true"
                />
              ))}
            </div>
          </div>
        </div>

        {review?.comment ? (
          <div className="mt-4 rounded-[12px] bg-[#FFF9EE] px-4 py-4">
            <p className="font-comfortaa text-[13px] leading-[21px] text-[#4A2C55]">
              &quot;{review.comment}&quot;
            </p>
          </div>
        ) : null}
      </div>
    </article>
  );
}

function HealthReportInteractionCard({
  appointment,
  onReply,
}: {
  appointment: DashboardAppointment;
  onReply: (reviewId: number, reply: string) => Promise<void>;
}) {
  const [reply, setReply] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const review = appointment.review;
  const rating = Math.max(0, Math.min(5, Math.round(review?.rating ?? 0)));
  const awaitingReply = appointment.reportInteractionState === "awaiting_reply";

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!review?.id || !reply.trim() || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onReply(review.id, reply.trim());
      setReply("");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <article className="rounded-[16px] bg-white p-5 shadow-[0px_4px_14px_rgba(0,0,0,0.1)]">
      <p className="font-comfortaa text-[11px] tracking-[0.5px] text-[#A07D72]">
        HEALTH REPORT
      </p>
      <h2 className="mt-1 font-comfortaa text-[20px] font-bold leading-[30px] text-[#4A2C55]">
        {awaitingReply ? "Reply to client review" : "Health report sent"}
      </h2>
      <div className="mt-4 flex items-center gap-3 rounded-[12px] bg-[#FAF8F4] px-3 py-3">
        <img
          src={appointment.avatarUrl}
          alt={appointment.petName}
          className="size-12 rounded-full object-cover"
        />
        <div className="min-w-0">
          <p className="font-comfortaa text-[15px] leading-[22px] text-[#4A2C55]">
            {appointment.petName}
          </p>
          <p className="font-comfortaa text-[12px] leading-[18px] text-[#8B6357]">
            {appointment.service}
          </p>
          {review ? (
            <div
              className="mt-1 flex gap-1"
              aria-label={`${rating} out of 5 stars`}
            >
              {Array.from({ length: 5 }, (_, index) => (
                <StarIcon
                  key={index}
                  className={`size-3.5 ${index < rating ? "fill-[#F59E0B] text-[#F59E0B]" : "text-[#D6CCC6]"}`}
                  aria-hidden="true"
                />
              ))}
            </div>
          ) : null}
        </div>
      </div>
      {review?.comment ? (
        <p className="mt-3 rounded-[8px] bg-[#FFF7ED] px-3 py-2 font-comfortaa text-[12px] leading-[18px] text-[#4A2C55]">
          &quot;{review.comment}&quot;
        </p>
      ) : null}
      {awaitingReply ? (
        <form className="mt-4 space-y-3" onSubmit={handleSubmit}>
          <textarea
            value={reply}
            onChange={(event) => setReply(event.target.value)}
            placeholder="Write a reply..."
            aria-label="Reply to client review"
            className="min-h-[88px] w-full rounded-[10px] border border-[#E6D9D2] px-3 py-2 font-comfortaa text-[13px] text-[#4A2C55] outline-none focus:border-[#DE6A07]"
          />
          <button
            type="submit"
            disabled={!reply.trim() || isSubmitting}
            className="flex h-11 w-full items-center justify-center rounded-full bg-[#DE6A07] font-comfortaa text-[14px] font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? <Spinner size="small" color="white" /> : "Reply"}
          </button>
        </form>
      ) : (
        <p className="mt-4 rounded-[10px] bg-[#EEF6FF] px-3 py-3 text-center font-comfortaa text-[12px] leading-[18px] text-[#2F5FD4]">
          Waiting for the client&apos;s review.
        </p>
      )}
    </article>
  );
}

function ServiceTerminationModal({
  open,
  isSubmitting,
  onClose,
  onSubmit,
}: {
  open: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (data: TerminateServiceIn) => Promise<void>;
}) {
  const isMobile = useIsMobile();
  const [reason, setReason] = useState("");
  const [description, setDescription] = useState("");
  const [refundableFee, setRefundableFee] = useState("0");
  const [resolution, setResolution] =
    useState<TerminateServiceResolution>("owner_approved");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setReason("");
    setDescription("");
    setRefundableFee("0");
    setResolution("owner_approved");
    setError("");
  }, [open]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      setError("Reason is required");
      return;
    }

    await onSubmit({
      reason: trimmedReason,
      description: description.trim(),
      refundable_service_fee: resolution === "owner_approved" ? refundableFee.trim() || "0" : "0",
      resolution,
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => !nextOpen && !isSubmitting && onClose()}
    >
      <DialogContent
        overlayClassName={isMobile ? "service-area-dialog-overlay" : undefined}
        className={cn(
          "border-0! bg-white! p-0! gap-0! [&>button]:hidden",
          isMobile
            ? "service-area-dialog inset-x-0! bottom-0! top-auto! mx-auto! flex! max-h-[88vh]! w-full! max-w-none! translate-x-0! translate-y-0! flex-col! rounded-b-none rounded-t-[calc(24*var(--px393))] shadow-[0px_25px_50px_-12px_rgba(0,0,0,0.25)]"
            : "left-1/2! top-1/2! grid! w-[min(520px,calc(100vw-48px))]! max-h-[88vh]! max-w-[520px]! -translate-x-1/2! -translate-y-1/2! overflow-hidden! rounded-[20px]! shadow-[0px_24px_60px_rgba(74,44,85,0.16)]"
        )}
      >
        <DialogTitle className="sr-only">Terminate service</DialogTitle>
        <DialogDescription className="sr-only">
          Document the reason for terminating this service.
        </DialogDescription>
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-4 overflow-y-auto px-[calc(24*var(--px393))] pb-[max(calc(24*var(--px393)),env(safe-area-inset-bottom))] pt-[calc(24*var(--px393))] sm:px-6 sm:pb-[max(24px,env(safe-area-inset-bottom))] sm:pt-6"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-comfortaa text-[16px] font-semibold leading-7 text-[#4A3C2A]">
                Terminate service
              </h2>
              <p className="font-comfortaa text-[12.25px] leading-[17.5px] text-[#4A5565]">
                Document the reason
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="flex size-5 shrink-0 items-center justify-center text-[#4A5565] transition-colors hover:text-[#4A3C2A] disabled:cursor-not-allowed disabled:opacity-60"
              aria-label="Close terminate service dialog"
            >
              <XIcon className="size-4 stroke-[1.5]" aria-hidden="true" />
            </button>
          </div>

          <CustomInput
            label="Reason of termination"
            value={reason}
            onChange={(event) => {
              setReason(event.target.value);
              setError("");
            }}
            disabled={isSubmitting}
            placeholder="Enter your reason"
            error={error}
          />

          <CustomTextarea
            label="Description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            disabled={isSubmitting}
            placeholder="Enter your note"
            className="text-[#4A3C2A]"
          />

          <div className="flex flex-col items-start gap-3">
            <CustomRadio
              variant="inline"
              label="Reason and refund approved by pet owner"
              isSelected={resolution === "owner_approved"}
              onClick={() => setResolution("owner_approved")}
              disabled={isSubmitting}
            />
            <CustomRadio
              variant="inline"
              label="Mutopia intervention required"
              isSelected={resolution === "mutopia_intervention"}
              onClick={() => setResolution("mutopia_intervention")}
              disabled={isSubmitting}
            />
          </div>

          {resolution === "owner_approved" ? (
            <CustomInput
              label="Refundable service fee"
              type="number"
              min="0"
              step="0.01"
              value={refundableFee}
              onChange={(event) => setRefundableFee(event.target.value)}
              disabled={isSubmitting}
              placeholder="Enter price"
              leftElement={
                <span className="mr-1 font-comfortaa text-[12.25px] text-[#717182]">
                  $
                </span>
              }
            />
          ) : (
            <p className="font-comfortaa text-[12.25px] leading-[17.5px] text-[#4A5565]">
              Mutopia will review the issue and decide the refund.
            </p>
          )}

          <div className="flex flex-col gap-[10px]">
            <OrangeButton
              type="submit"
              fullWidth
              textSize={14}
              loading={isSubmitting}
            >
              Submit
            </OrangeButton>
            <OrangeButton
              type="button"
              variant="outline"
              fullWidth
              textSize={14}
              onClick={onClose}
            >
              Cancel
            </OrangeButton>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function TotalEstimationCard({
  appointment,
  plain = false,
}: {
  appointment: DashboardAppointment;
  plain?: boolean;
}) {
  const [isExpanded, setIsExpanded] = useState(true);

  return (
    <article
      className={`rounded-[calc(12*var(--px393))] bg-white p-[calc(20*var(--px393))] shadow-[0px_8px_12px_-5px_rgba(0,0,0,0.1)] sm:rounded-xl sm:p-6 ${plain ? "" : "border-2 border-solid border-[#DE6A07]"}`}
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
        <div className="flex flex-col gap-1 text-[#4A5565]">
          <h2 className="font-comfortaa text-[16px] font-semibold leading-7 text-[#4A3C2A]">
            Total estimation for the service
          </h2>
          <p className="font-comfortaa text-[12.25px] leading-[17.5px]">
            Our groomer will evaluate the final price
          </p>
        </div>

        <div className="flex w-full flex-col items-end gap-1.5 sm:w-[428px]">
          {appointment.priceSummary ? <EstimationPriceSummary
            {...appointment.priceSummary}
            membershipVerb="was"
            paymentLabel="Total payable"
            toggle={<button
              type="button"
              onClick={() => setIsExpanded((value) => !value)}
              className="flex size-5 cursor-pointer items-center justify-center rounded-[8px] transition-colors hover:border hover:border-[#8B6357]"
              aria-expanded={isExpanded}
              aria-label="Toggle total estimation details"
            >
              <AccordionChevron
                open={isExpanded}
                className="size-5 text-[#4A3C2A]"
              />
            </button>}
          /> : <p className="font-comfortaa text-[16px] font-bold text-[#DE6A07]">{appointment.totalEstimate}</p>}

          {isExpanded ? (
            <>
              {appointment.priceAdjustmentLines.length > 0 ? (
                <div className="mt-2 flex w-full flex-col gap-2 border-t border-[rgba(0,0,0,0.1)] pt-2">
                  {appointment.priceAdjustmentLines.map((line) => (
                    <AmountRow
                      key={`${line.label}-${line.amount}`}
                      line={line}
                    />
                  ))}
                </div>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function AmountRow({
  line,
  className = "text-[#4A3C2A]",
}: {
  line: DashboardAmountLine;
  className?: string;
}) {
  return (
    <div
      className={`flex items-start justify-between gap-3 font-comfortaa text-[12px] font-bold leading-4 ${className}`}
    >
      <p className="min-w-0 flex-1 break-words">{line.label}</p>
      {line.amount ? (
        <p className="shrink-0 text-right">{line.amount}</p>
      ) : null}
    </div>
  );
}

function formatAddOnPrice(value: number | string): string {
  const raw =
    typeof value === "number"
      ? value
      : Number(String(value).replace(/[^0-9.-]/g, ""));
  if (!Number.isFinite(raw))
    return String(value).startsWith("$") ? String(value) : `$${value}`;
  return Number.isInteger(raw) ? `$${raw}` : `$${raw.toFixed(2)}`;
}

function normalizeCheckUpWeightUnit(value?: string): string {
  const normalizedValue = value?.trim().toLowerCase();
  if (normalizedValue === "kg") return "kg";
  return "lbs";
}

function CheckUpTabBadge({
  tab,
  activeTab,
  onClick,
}: {
  tab: CheckUpTab;
  activeTab: CheckUpTab;
  onClick: () => void;
}) {
  const labelByTab: Record<CheckUpTab, string> = {
    photo: "Photo",
    weight: "Weight",
    "add-ons": "Add-ons",
    personalization: "Personalization",
  };
  const isActive = tab === activeTab;

  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-6 cursor-pointer items-center gap-1 rounded-xl border px-[9px] py-[5px] font-comfortaa text-[10px] font-bold leading-[14px] ${
        isActive
          ? "border-[#DE6A07] text-[#DE6A07]"
          : "border-[#4C4C4C] text-[#4C4C4C]"
      }`}
    >
      {labelByTab[tab]}
      {isActive ? (
        <Icon
          name="chevron-down"
          className="size-3 rotate-180 text-current"
          aria-hidden="true"
        />
      ) : null}
    </button>
  );
}

function PriceInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <CustomInput
      label={label}
      type="number"
      step="0.01"
      min="0"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder="Enter price"
      leftElement={
        <span className="mr-1 font-comfortaa text-[12.25px] text-[#717182]">
          $
        </span>
      }
    />
  );
}

function buildVisibleAddOns(
  items: AddOnOut[],
  selectedIds: number[]
): AddOnOut[] {
  const baseItems = items.filter((item) => !item.is_variable);
  const visibleItems = baseItems.slice(0, 6);
  const visibleItemIds = new Set(visibleItems.map((item) => item.id));
  const selectedItems = baseItems.filter(
    (item) => selectedIds.includes(item.id) && !visibleItemIds.has(item.id)
  );
  return [...visibleItems, ...selectedItems];
}

function GroomerCheckUpModal({
  open,
  appointment,
  onClose,
  onSubmitted,
}: {
  open: boolean;
  appointment: DashboardAppointment | null;
  onClose: () => void;
  onSubmitted: (payload: {
    bookingId: number;
    weightValue: string;
    weightUnit: string;
    selectedAddOnIds: number[];
    personalization: Record<string, string>;
    description: string;
    result: Awaited<ReturnType<typeof submitGroomerCheckUpCheckout>>;
  }) => void;
}) {
  const isMobile = useIsMobile();
  const [activeTab, setActiveTab] = useState<CheckUpTab>("weight");
  const [beforePhotoUploadItems, setBeforePhotoUploadItems] = useState<
    FileUploadItem[]
  >([]);
  const [arrivalObservationNote, setArrivalObservationNote] = useState("");
  const [observationLocked, setObservationLocked] = useState(false);
  const [beforePhotoError, setBeforePhotoError] = useState("");
  const [weightValue, setWeightValue] = useState("");
  const [weightUnit, setWeightUnit] = useState("lbs");
  const [selectedServiceId, setSelectedServiceId] = useState<number | null>(
    null
  );
  const [addOns, setAddOns] = useState<AddOnOut[]>([]);
  const [selectedAddOnIds, setSelectedAddOnIds] = useState<number[]>([]);
  const [personalization, setPersonalization] = useState<
    Record<string, string>
  >({});
  const [description, setDescription] = useState("");
  const [isApproved, setIsApproved] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setActiveTab("photo");
    setBeforePhotoUploadItems([]);
    setArrivalObservationNote("");
    setObservationLocked(false);
    setBeforePhotoError("");
    setWeightValue(appointment?.weightValue || "");
    setWeightUnit(normalizeCheckUpWeightUnit(appointment?.weightUnit));
    setSelectedServiceId(
      appointment?.pendingCheckUp?.details?.service_id ??
        appointment?.serviceId ??
        null
    );
    setAddOns([]);
    const initialSelectedAddOnIds =
      appointment?.pendingCheckUp?.details?.proposedAddonIds ??
      appointment?.addonIds ??
      [];
    setSelectedAddOnIds(initialSelectedAddOnIds);
    setPersonalization(
      appointment?.pendingCheckUp?.details?.proposedPersonalization ??
        appointment?.currentPersonalization ??
        {}
    );
    setDescription(appointment?.pendingCheckUp?.details?.description ?? "");
    setIsApproved(true);
    setIsSubmitting(false);
    getAddOns()
      .then((items) => {
        const visibleItems = buildVisibleAddOns(items, initialSelectedAddOnIds);
        setAddOns(visibleItems);
      })
      .catch((error) => {
        console.error("Failed to load add-ons:", error);
        setAddOns([]);
      });
    const bookingId = Number(appointment?.id);
    if (Number.isFinite(bookingId)) {
      getCheckInObservation(bookingId)
        .then((observation) => {
          setArrivalObservationNote(
            (current) => current || observation.arrival_note
          );
          setObservationLocked(observation.locked);
          setBeforePhotoUploadItems((current) =>
            current.length > 0
              ? current
              : observation.photos.map((photo) => ({
                  file: new File([], photo.original_filename, {
                    type: photo.normalized_mime_type,
                  }),
                  previewUrl: photo.url,
                  serverUrl: photo.url,
                  photoId: photo.id,
                  uploadStatus: "uploaded" as const,
                  uploadProgress: 100,
                }))
          );
        })
        .catch((error) => {
          console.error("Failed to load check-in observation:", error);
          setBeforePhotoError("Failed to load arrival photos");
        });
    }
  }, [
    appointment?.addonIds,
    appointment?.addonQuantities,
    appointment?.currentPersonalization,
    appointment?.id,
    appointment?.pendingCheckUp?.details?.description,
    appointment?.pendingCheckUp?.details?.addons,
    appointment?.pendingCheckUp?.details?.service_id,
    appointment?.pendingCheckUp?.details?.proposedAddonIds,
    appointment?.pendingCheckUp?.details?.proposedPersonalization,
    appointment?.weightUnit,
    appointment?.weightValue,
    appointment?.serviceId,
    appointment?.petType,
    open,
  ]);

  const toggleAddOn = (id: number, checked: boolean) => {
    setSelectedAddOnIds((current) =>
      checked
        ? [...new Set([...current, id])]
        : current.filter((itemId) => itemId !== id)
    );
  };

  const handleBeforePhotoChange = async (files: File[]) => {
    setBeforePhotoError("");
    if (!appointment?.id) return;
    const existingFiles = new Set(
      beforePhotoUploadItems.map((item) => item.file)
    );
    const newFiles = files.filter((file) => !existingFiles.has(file));
    if (newFiles.length === 0) return;
    const bookingId = Number(appointment.id);
    if (!Number.isFinite(bookingId)) return;

    const localItems = newFiles.map<FileUploadItem>((file) => ({
      file,
      previewUrl: URL.createObjectURL(file),
      uploadProgress: 0,
      uploadStatus: "uploading",
    }));
    setBeforePhotoUploadItems((current) => [...current, ...localItems]);

    await Promise.all(
      newFiles.map(async (file) => {
        try {
          const uploaded = await uploadCheckInObservationPhoto(
            bookingId,
            file,
            (progress) => {
              setBeforePhotoUploadItems((current) =>
                current.map((item) =>
                  item.file === file
                    ? {
                        ...item,
                        uploadStatus: "uploading",
                        uploadProgress: progress,
                      }
                    : item
                )
              );
            }
          );
          setBeforePhotoUploadItems((current) =>
            current.map((item) => {
              if (item.file !== file) return item;
              if (item.previewUrl.startsWith("blob:"))
                URL.revokeObjectURL(item.previewUrl);
              return {
                ...item,
                uploadStatus: "uploaded",
                uploadProgress: 100,
                photoId: uploaded.id,
                serverUrl: uploaded.url,
                previewUrl: uploaded.url,
              };
            })
          );
        } catch (error) {
          console.error("Failed to upload before service photo:", error);
          setBeforePhotoUploadItems((current) =>
            current.map((item) =>
              item.file === file
                ? { ...item, uploadStatus: "error", errorType: "upload" }
                : item
            )
          );
          setBeforePhotoError("Some arrival photos failed to upload");
        }
      })
    );
  };

  const handleRemoveBeforePhoto = async (index: number) => {
    const item = beforePhotoUploadItems[index];
    const bookingId = Number(appointment?.id);
    if (!item || !Number.isFinite(bookingId)) return;
    try {
      if (item.photoId)
        await deleteCheckInObservationPhoto(bookingId, item.photoId);
      if (item.previewUrl.startsWith("blob:"))
        URL.revokeObjectURL(item.previewUrl);
      setBeforePhotoUploadItems((current) =>
        current.filter((_, itemIndex) => itemIndex !== index)
      );
    } catch (error) {
      console.error("Failed to remove arrival photo:", error);
      setBeforePhotoError("Failed to remove arrival photo");
    }
  };

  const handleNext = async () => {
    if (!appointment?.id) return;

    if (activeTab === "photo") {
      if (
        !beforePhotoUploadItems.some((item) => item.uploadStatus === "uploaded")
      ) {
        setBeforePhotoError("At least one before service photo is required");
        return;
      }
      setIsSubmitting(true);
      try {
        await saveCheckInObservation(
          Number(appointment.id),
          arrivalObservationNote
        );
        setActiveTab("weight");
      } catch (error) {
        console.error("Failed to save check-in observation:", error);
        setBeforePhotoError("Failed to save arrival observation");
      } finally {
        setIsSubmitting(false);
      }
      return;
    }
    if (activeTab === "weight") {
      setActiveTab("add-ons");
      return;
    }
    if (activeTab === "add-ons") {
      setActiveTab("personalization");
      return;
    }

    const bookingId = Number(appointment.id);
    if (!Number.isFinite(bookingId)) return;
    if (
      !beforePhotoUploadItems.some((item) => item.uploadStatus === "uploaded")
    ) {
      setBeforePhotoError("At least one before service photo is required");
      setActiveTab("photo");
      return;
    }

    setIsSubmitting(true);
    try {
      if (
        Object.values(personalization).some(
          (value) => value.trim() !== "" && Number(value) < 0
        )
      ) {
        toast.error("Manual amounts cannot be negative");
        return;
      }
      const normalizedPersonalization = Object.entries(personalization).reduce<
        Record<string, string>
      >((next, [key, value]) => {
        const normalizedValue = value.trim();
        if (!normalizedValue) return next;
        next[key] = normalizedValue;
        return next;
      }, {});
      const result = await submitGroomerCheckUpCheckout(bookingId, {
        service_id: selectedServiceId,
        weight_value: weightValue.trim() || undefined,
        weight_unit: weightUnit,
        add_on_ids: selectedAddOnIds,
        add_on_quantities: Object.fromEntries(
          selectedAddOnIds.map((id) => [id, 1])
        ),
        personalization: normalizedPersonalization,
        description,
      });
      if (result.status === "client_confirmation_required") {
        toast.success(
          Number(result.amount) < 0
            ? "Refund request sent to pet owner"
            : "Payment request sent to pet owner"
        );
      } else {
        toast.success("No check-in adjustment required");
      }
      onSubmitted({
        bookingId,
        weightValue,
        weightUnit,
        selectedAddOnIds,
        personalization: normalizedPersonalization,
        description,
        result,
      });
      onClose();
    } catch (error) {
      console.error("Failed to submit check-up:", error);
      toast.error("Failed to submit check-up");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && onClose()}>
      <DialogContent
        showCloseButton={false}
        overlayClassName={isMobile ? "service-area-dialog-overlay" : undefined}
        className={cn(
          "border-0! bg-white! p-0! gap-0! [&>button]:top-[calc(24*var(--px393))] [&>button]:right-[calc(24*var(--px393))] sm:[&>button]:top-6 sm:[&>button]:right-6",
          isMobile
            ? "service-area-dialog inset-x-0! bottom-0! top-auto! mx-auto! flex! h-[88vh]! max-h-[88vh]! w-full! max-w-none! translate-x-0! translate-y-0! flex-col! rounded-b-none rounded-t-[calc(24*var(--px393))] shadow-[0px_25px_50px_-12px_rgba(0,0,0,0.25)]"
            : "left-1/2! top-1/2! flex! h-[min(88vh,760px)]! max-h-[min(88vh,760px)]! w-[min(100%-32px,420px)]! -translate-x-1/2! -translate-y-1/2! flex-col! overflow-hidden! rounded-[20px]! shadow-[0px_18px_40px_rgba(0,0,0,0.18)]"
        )}
      >
        <DialogTitle className="sr-only">Groomer check up</DialogTitle>
        <DialogDescription className="sr-only">
          Confirm with pet owner before add extra service.
        </DialogDescription>
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="shrink-0 px-[calc(24*var(--px393))] pb-[calc(12*var(--px393))] pt-[calc(24*var(--px393))] sm:px-6 sm:pb-3 sm:pt-6">
            <div className="flex flex-col gap-[14px]">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="font-comfortaa text-[16px] font-semibold leading-7 text-[#4A3C2A]">
                    Groomer check up
                  </h2>
                  <p className="font-comfortaa text-[12.25px] leading-[17.5px] text-[#4A5565]">
                    We&apos;ll show before and after photo to pet owner
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex size-5 shrink-0 items-center justify-center text-[#4A5565] transition-colors hover:text-[#4A3C2A]"
                  aria-label="Close groomer check up dialog"
                >
                  <XIcon className="size-4 stroke-[1.5]" aria-hidden="true" />
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {(
                  [
                    "photo",
                    "weight",
                    "add-ons",
                    "personalization",
                  ] as CheckUpTab[]
                ).map((tab) => (
                  <CheckUpTabBadge
                    key={tab}
                    tab={tab}
                    activeTab={activeTab}
                    onClick={() => setActiveTab(tab)}
                  />
                ))}
              </div>
            </div>
          </div>

          <div
            className={cn(
              "min-h-0 flex-1 touch-pan-y overscroll-contain overflow-y-auto px-[calc(24*var(--px393))] [-webkit-overflow-scrolling:touch] sm:px-6",
              isMobile
                ? "pb-[max(calc(24*var(--px393)),env(safe-area-inset-bottom))] sm:pb-[max(24px,env(safe-area-inset-bottom))]"
                : "pb-6"
            )}
          >
            <div className="flex flex-col gap-[14px]">
              {activeTab === "photo" ? (
                <CheckInObservationPhotoTab
                  items={beforePhotoUploadItems}
                  note={arrivalObservationNote}
                  disabled={isSubmitting || observationLocked}
                  error={beforePhotoError}
                  onFilesSelected={handleBeforePhotoChange}
                  onRemove={handleRemoveBeforePhoto}
                  onNoteChange={setArrivalObservationNote}
                />
              ) : null}

              {activeTab === "weight" ? (
                <div className="flex min-h-[130px] flex-col gap-3 rounded-[12px] bg-white p-5 shadow-[0px_8px_12px_-5px_rgba(0,0,0,0.1)]">
                  <p className="font-comfortaa text-[14px] font-bold leading-5 text-[#DE6A07]">
                    Verify weight with pet owner
                  </p>
                  <div className="flex w-full flex-col items-start gap-2">
                    <div className="flex h-[12.25px] w-full items-center gap-[7px]">
                      <p className="font-comfortaa text-[14px] leading-[22.75px] text-[#4a3c2a]">
                        Weight (lbs or kg)
                      </p>
                    </div>
                    <div className="group flex w-full items-start sm:w-[200px]">
                      <div className="relative h-9 flex-1 shrink-0 rounded-bl-[12px] rounded-tl-[12px] bg-white">
                        <div className="flex size-full items-center overflow-clip rounded-[inherit] px-4 py-1">
                          <input
                            type="text"
                            placeholder="Enter weight"
                            value={weightValue}
                            onChange={(event) =>
                              setWeightValue(event.target.value)
                            }
                            className="flex-1 border-none bg-transparent font-comfortaa text-[12.25px] text-[#717182] outline-none placeholder:text-[#717182]"
                          />
                        </div>
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 rounded-bl-[12px] rounded-tl-[12px] border border-solid border-gray-200 transition-colors duration-200 group-hover:border-[#717182] group-focus-within:!border-[#2374ff]"
                        />
                      </div>
                      <div className="shrink-0 opacity-80">
                        <CustomSelect
                          placeholder="Select"
                          value={weightUnit}
                          onValueChange={(value) => setWeightUnit(value)}
                          className="w-auto"
                          noLeftRadius
                        >
                          <CustomSelectItem value="kg">kg</CustomSelectItem>
                          <CustomSelectItem value="lbs">lbs</CustomSelectItem>
                        </CustomSelect>
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}

              {activeTab === "add-ons" ? (
                <div className="flex w-full flex-col items-start gap-5 rounded-[12px] bg-white p-5 shadow-[0px_8px_12px_-5px_rgba(0,0,0,0.1)]">
                  <div className="flex w-full flex-col items-start gap-1">
                    <p className="font-comfortaa text-[16px] font-semibold leading-7 text-[#4a3c2a]">
                      Most popular add-ons
                    </p>
                    <p className="font-comfortaa text-[12.25px] leading-[17.5px] text-[#4a5565]">
                      Add extra pampering for your furry friend
                    </p>
                  </div>
                  <div className="grid w-full grid-cols-1 gap-4">
                    {addOns.map((addOn) => (
                      <CommonCheckbox
                        key={addOn.id}
                        name={addOn.name}
                        description={addOn.description ?? undefined}
                        price={formatAddOnPrice(addOn.price)}
                        duration={addOn.service_time || undefined}
                        checked={selectedAddOnIds.includes(addOn.id)}
                        onCheckedChange={(checked) =>
                          toggleAddOn(addOn.id, checked)
                        }
                      />
                    ))}
                  </div>
                </div>
              ) : null}

              {activeTab === "personalization" ? (
                <div className="flex flex-col gap-3">
                  <p className="font-comfortaa text-[14px] font-bold leading-5 text-[#DE6A07]">
                    Personalized service
                  </p>
                  <p className="font-comfortaa text-[10px] leading-4 text-[#4A5565]">
                    Enter a non-negative amount for each applicable item.
                  </p>
                  {PERSONALIZATION_FIELDS.map((field) => (
                    <PriceInput
                      key={field.key}
                      label={field.label}
                      value={personalization[field.key] ?? ""}
                      onChange={(value) =>
                        setPersonalization((current) => ({
                          ...current,
                          [field.key]: value,
                        }))
                      }
                    />
                  ))}
                  <CustomTextarea
                    label="Description"
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    placeholder="Enter your note"
                    showResizeHandle={false}
                    className="min-h-[82px]"
                  />
                  <button
                    type="button"
                    onClick={() => setIsApproved((current) => !current)}
                    className="flex items-center gap-2 text-left font-comfortaa text-[12px] font-bold leading-[17.5px] text-[#4A3C2A]"
                  >
                    <span
                      className={`flex size-4 items-center justify-center border ${isApproved ? "border-[#DE6A07] bg-[#DE6A07]" : "border-[#717182] bg-white"}`}
                    >
                      {isApproved ? (
                        <Icon
                          name="check"
                          className="size-3 text-white"
                          aria-hidden="true"
                        />
                      ) : null}
                    </span>
                    Service and price approved by pet owner
                  </button>
                </div>
              ) : null}

              <div className="flex flex-col gap-[10px]">
                <OrangeButton
                  type="button"
                  fullWidth
                  textSize={14}
                  loading={isSubmitting}
                  onClick={handleNext}
                >
                  {activeTab === "personalization" ? "Submit" : "Next"}
                </OrangeButton>
                <OrangeButton
                  type="button"
                  variant="outline"
                  fullWidth
                  textSize={14}
                  onClick={onClose}
                >
                  Cancel
                </OrangeButton>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function PackageAndAddonCard({
  appointment,
  onModify,
}: {
  appointment: DashboardAppointment;
  onModify: () => void;
}) {
  const [isExpanded, setIsExpanded] = useState(true);
  const hasAddons = appointment.addonLines.length > 0;
  const pendingCheckUp = appointment.pendingCheckUp;
  const checkUpBill = pendingCheckUp ?? appointment.settledCheckUp;
  const totalLabel = pendingCheckUp?.details?.proposed_final_amount
    ? formatMoneyValue(pendingCheckUp.details.proposed_final_amount)
    : formatMoneyValue(
        appointment.packageLines.reduce((sum, line) => sum + parseMoneyValue(line.amount), 0) +
          appointment.addonLines.reduce((sum, line) => sum + parseMoneyValue(line.amount), 0) +
          appointment.priceAdjustmentLines.reduce((sum, line) => sum + parseMoneyValue(line.amount), 0) +
          (appointment.settledCheckUp?.displayItems.reduce((sum, line) => sum + parseMoneyValue(line.amount), 0) ?? 0)
      );

  return (
    <article className="rounded-[12px] bg-white p-6 shadow-[0px_8px_6px_rgba(0,0,0,0.10)]">
      <div className="flex flex-col gap-3">
        <h2 className="font-comfortaa text-[16px] font-semibold leading-7 text-[#4A3C2A]">
          Verify package and add-on
        </h2>

        <button
          type="button"
          onClick={() => setIsExpanded((value) => !value)}
          aria-expanded={isExpanded}
          className="flex w-full cursor-pointer items-center justify-between gap-3 text-left"
        >
          <span className="min-w-0 flex-1 font-comfortaa text-[12.25px] leading-[17.5px] text-[#4A5565]">
            Total estimation for the service
          </span>
          <span className="flex shrink-0 items-start gap-2">
            <span className="text-right font-comfortaa text-[16px] font-semibold leading-7 text-[#DE6A07]">
              {totalLabel}
            </span>
            <AccordionChevron
              open={isExpanded}
              className="mt-1 size-5 text-[#8B6357]"
            />
          </span>
        </button>

        <AccordionPanel
          open={isExpanded}
          contentClassName="flex flex-col gap-3"
        >
          <div className="flex flex-col gap-1">
            <p className="font-comfortaa text-[10px] leading-3 text-[#4A3C2A]">
              {appointment.packageLabel}
            </p>
            <div>
              {appointment.packageLines.map((line) => (
                <AmountRow key={`${line.label}-${line.amount}`} line={line} />
              ))}
            </div>
            <div className="border-t border-[#4A3C2A] pt-1">
              <AmountRow
                line={{
                  label: "Subtotal",
                  amount: appointment.packageSubtotal,
                }}
              />
            </div>
          </div>

          {hasAddons ? (
            <div className="flex flex-col gap-1">
              <p className="font-comfortaa text-[10px] leading-3 text-[#4A3C2A]">
                Add-on
              </p>
              <div>
                {appointment.addonLines.map((line) => (
                  <AmountRow key={`${line.label}-${line.amount}`} line={line} />
                ))}
              </div>
              <div className="border-t border-[#4A3C2A] pt-1">
                <AmountRow
                  line={{
                    label: "Subtotal",
                    amount: appointment.addonSubtotal,
                  }}
                />
              </div>
            </div>
          ) : null}

          {appointment.priceAdjustmentLines.length > 0 ? (
            <div className="border-t border-[#4A3C2A] pt-1">
              {appointment.priceAdjustmentLines.map((line) => (
                <AmountRow key={`${line.label}-${line.amount}`} line={line} />
              ))}
            </div>
          ) : null}

          {checkUpBill?.displayItems.length ? (
            <PendingCheckUpBill pendingCheckUp={checkUpBill} />
          ) : null}

          <OrangeButton
            type="button"
            variant="secondary"
            size="compact"
            className="mt-1 w-[87px]"
            onClick={onModify}
          >
            Modify
          </OrangeButton>
        </AccordionPanel>
      </div>
    </article>
  );
}

function PendingCheckUpBill({
  pendingCheckUp,
}: {
  pendingCheckUp: PendingCheckUpSummary;
}) {
  const subtotal = pendingCheckUp.displayItems.reduce(
    (sum, item) => sum + parseMoneyValue(item.amount),
    0
  );
  return (
    <div className="flex flex-col gap-1 border-t border-[#4A3C2A] pt-2 font-comfortaa text-[#DE6A07]">
      <p className="text-[10px] leading-3">Check-in adjustment</p>
      {pendingCheckUp.displayItems.map((item) => (
        <AmountRow
          key={`${item.label}-${item.amount}`}
          line={item}
          className="text-[#DE6A07]"
        />
      ))}
      <div className="border-t border-[#4A3C2A] pt-1">
        <AmountRow
          line={{
            label: "Subtotal",
            amount:
              subtotal < 0
                ? `-${formatMoneyValue(-subtotal)}`
                : formatMoneyValue(subtotal),
          }}
          className="text-[#DE6A07]"
        />
      </div>
    </div>
  );
}

function BookingRequestItem({
  request,
  onConfirmOriginalTime,
  onProposeNewTime,
  onDecline,
}: {
  request: BookingRequest;
  onConfirmOriginalTime: (
    request: BookingRequest,
    confirmedTime: BookingRequestDecisionTimeOption
  ) => Promise<void>;
  onProposeNewTime: (
    request: BookingRequest,
    timeOptions: BookingRequestDecisionTimeOption[]
  ) => Promise<void>;
  onDecline: (request: BookingRequest) => Promise<void>;
}) {
  return (
    <BookingRequestInteraction
      request={request}
      passAppointmentContextLabel="DASHBOARD > BOOKING REQUEST"
      passAppointmentReturnLabel="Back to dashboard"
      onConfirmOriginalTime={onConfirmOriginalTime}
      onProposeNewTime={onProposeNewTime}
      onDecline={onDecline}
    />
  );
}

function BookingRequestCard({
  requests,
  onConfirmOriginalTime,
  onProposeNewTime,
  onDecline,
}: {
  requests: BookingRequest[];
  onConfirmOriginalTime: (
    request: BookingRequest,
    confirmedTime: BookingRequestDecisionTimeOption
  ) => Promise<void>;
  onProposeNewTime: (
    request: BookingRequest,
    timeOptions: BookingRequestDecisionTimeOption[]
  ) => Promise<void>;
  onDecline: (request: BookingRequest) => Promise<void>;
}) {
  return (
    <article className="rounded-[16px] bg-white px-5 py-5 shadow-[0px_4px_12px_rgba(0,0,0,0.08)]">
      <p className="font-comfortaa text-[12px] leading-[18px] tracking-[0.5px] text-[#8B6357]">
        BOOKING REQUEST
      </p>
      <h3 className="mt-1 font-comfortaa text-[20px] font-bold leading-[30px] text-[#4A2C55]">
        Confirm appointment
      </h3>

      <div className="mt-4 flex flex-col gap-4">
        {requests.map((request) => (
          <BookingRequestItem
            key={request.invitationId ?? request.id}
            request={request}
            onConfirmOriginalTime={onConfirmOriginalTime}
            onProposeNewTime={onProposeNewTime}
            onDecline={onDecline}
          />
        ))}
      </div>
    </article>
  );
}

function getInvitationErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpError) {
    const data =
      error.data && typeof error.data === "object" && !Array.isArray(error.data)
        ? (error.data as { error?: string })
        : null;
    if (typeof data?.error === "string" && data.error.trim())
      return data.error.trim();
    if (error.message.trim()) return error.message.trim();
  }

  return fallback;
}

function DailyGoalProgressCard({ dailyGoal }: { dailyGoal: DashboardGoal }) {
  const hasJobProgress =
    dailyGoal.completed !== null && dailyGoal.total !== null;
  const safeTotal =
    dailyGoal.total && dailyGoal.total > 0 ? dailyGoal.total : 1;
  const progress = hasJobProgress
    ? `${Math.min(((dailyGoal.completed ?? 0) / safeTotal) * 100, 100)}%`
    : "0%";
  const completedLabel =
    dailyGoal.completed === null ? "-" : String(dailyGoal.completed);
  const totalLabel = dailyGoal.total === null ? "-" : String(dailyGoal.total);
  const isUnavailable = dailyGoal.isUnavailable;

  return (
    <article className="rounded-[16px] bg-white px-4 py-4 shadow-[0px_4px_12px_rgba(0,0,0,0.08)]">
      <h2 className="font-comfortaa text-[16px] leading-6 text-[#4A2C55]">
        Today&apos;s work progress
      </h2>
      <div className="mt-3 h-[6px] rounded-full bg-[#E5E7EB]">
        <div
          className="h-full rounded-full bg-[#00A63E]"
          style={{ width: progress }}
        />
      </div>
      <div
        className={`mt-3 inline-flex rounded-full px-[10px] py-[2px] ${isUnavailable ? "bg-[#F3F4F6]" : "bg-[#DCFCE7]"}`}
      >
        <div className="flex items-center gap-1.5">
          <Icon
            name="target"
            className={`size-4 ${isUnavailable ? "text-[#6B7280]" : "text-[#16A34A]"}`}
            aria-hidden="true"
          />
          <span
            className={`font-comfortaa text-[10px] font-bold leading-[15px] ${isUnavailable ? "text-[#6B7280]" : "text-[#16A34A]"}`}
          >
            {isUnavailable
              ? "Today’s progress is temporarily unavailable"
              : `${completedLabel} of ${totalLabel} jobs completed`}
          </span>
        </div>
      </div>
      <div
        className={`mt-3 rounded-[12px] px-3 py-3 ${isUnavailable ? "border border-[#E5E7EB] bg-[#F9FAFB]" : "border border-[#BBF7D0] bg-[#F0FDF4]"}`}
      >
        <div className="flex items-start gap-2">
          <div
            className={`mt-0.5 flex h-6 w-6 items-center justify-center rounded-full ${isUnavailable ? "bg-[#9CA3AF]" : "bg-[#00A63E]"}`}
          >
            <Icon
              name="star-2"
              className="size-4 text-white"
              aria-hidden="true"
            />
          </div>
          <div>
            <p
              className={`font-comfortaa text-[13px] leading-[19.5px] ${isUnavailable ? "text-[#4B5563]" : "text-[#166534]"}`}
            >
              {isUnavailable ? (
                "We couldn’t load your goal summary right now."
              ) : (
                <>
                  You&apos;re{" "}
                  <span className="text-[#00A63E]">
                    {dailyGoal.remainingAmount}
                  </span>{" "}
                  away from your daily goal!
                </>
              )}
            </p>
            <p
              className={`mt-0.5 font-comfortaa text-[10px] leading-[15px] ${isUnavailable ? "text-[#6B7280]" : "text-[#16A34A]"}`}
            >
              {isUnavailable
                ? "Please refresh in a moment."
                : `Goal: ${dailyGoal.goalAmount} • Current: ${dailyGoal.currentAmount}`}
            </p>
          </div>
        </div>
      </div>
    </article>
  );
}

function DashboardMetricCard({
  icon,
  value,
  label,
  onClick,
}: {
  icon: "logo-mark" | "star-2";
  value: string;
  label: string;
  onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} className="w-full cursor-pointer rounded-[16px] bg-white px-4 py-4 text-center shadow-[0px_4px_12px_rgba(0,0,0,0.08)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#633479]">
      <div className="flex justify-center">
        {icon === "logo-mark" ? (
          <Icon
            name={icon}
            className="size-10 text-[#633479]"
            aria-hidden="true"
          />
        ) : (
          <div className="flex size-10 items-center justify-center rounded-full bg-[#FFF5D6]">
            <Icon
              name={icon}
              className="size-5 text-[#F59E0B]"
              aria-hidden="true"
            />
          </div>
        )}
      </div>
      <p className="mt-3 font-comfortaa text-[22px] leading-[28px] text-[#4A2C55]">
        {value}
      </p>
      <p className="mt-1 font-comfortaa text-[11px] leading-[16.5px] text-[#8B6357]">
        {label}
      </p>
    </button>
  );
}

function BookingRequestSuccessAlert({
  kind,
  onScheduleClick,
}: {
  kind: BookingRequestSuccessAlertKind;
  onScheduleClick: () => void;
}) {
  const leadingText =
    kind === "confirm"
      ? "Appointment confirmation has been sent. You can verify in "
      : "New times have been proposed and sent. You can verify in ";

  return (
    <div
      role="status"
      className="flex items-center overflow-hidden rounded-[8px] border border-[#6AA31C] bg-[#F4FFDE] px-4 py-2"
    >
      <div className="flex w-full items-start gap-2">
        <span className="mt-0.5 flex size-3 shrink-0 items-center justify-center rounded-full bg-[#6AA31C]">
          <Icon name="check" className="size-2 text-white" aria-hidden="true" />
        </span>
        <p className="min-w-0 flex-1 font-comfortaa text-[12px] font-bold leading-4 text-[#467900]">
          {leadingText}
          <button
            type="button"
            onClick={onScheduleClick}
            className="inline font-comfortaa text-[12px] font-bold leading-4 text-[#467900] underline underline-offset-[2px]"
          >
            Schedule
          </button>
          .
        </p>
      </div>
    </div>
  );
}

export default function GroomerDashboardPage() {
  const navigate = useNavigate();
  const [now, setNow] = useState(() => new Date());
  const [devTravelStatus, setDevTravelStatus] = useState<
    "" | "traveling" | "checked_in" | "in_progress"
  >("");
  const [isCancelAppointmentModalOpen, setIsCancelAppointmentModalOpen] =
    useState(false);
  const [isCheckUpOpen, setIsCheckUpOpen] = useState(false);
  const [isTerminateServiceOpen, setIsTerminateServiceOpen] = useState(false);
  const [bookingRequestSuccessAlert, setBookingRequestSuccessAlert] =
    useState<BookingRequestSuccessAlertKind | null>(null);
  const {
    nextAppointment,
    pendingReports,
    reportInteractions,
    bookingRequests,
    dailyGoal,
    metrics,
    isLoadingDashboard,
    hasLoadedDashboard,
    isStartingTravel,
    isCancelingTravel,
    isCheckingIn,
    isStartingGrooming,
    isCompletingService,
    isTerminatingService,
    fetchDashboard,
    fetchPendingBookingRequests,
    applyCheckUpCheckoutPreview,
    startTravel,
    cancelTravel,
    checkIn,
    startGrooming,
    completeService,
    terminateService,
  } = useGroomerDashboardStore();

  useEffect(() => {
    fetchDashboard().catch((error) => {
      console.error("Failed to load groomer dashboard:", error);
    });
  }, [fetchDashboard]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!bookingRequestSuccessAlert) return;
    const timeoutId = window.setTimeout(
      () => setBookingRequestSuccessAlert(null),
      5000
    );
    return () => window.clearTimeout(timeoutId);
  }, [bookingRequestSuccessAlert]);

  const enableDevTravelTest =
    import.meta.env.DEV &&
    new URLSearchParams(window.location.search).get("devTravelTest") === "1";
  const effectiveAppointment =
    nextAppointment && devTravelStatus
      ? { ...nextAppointment, status: devTravelStatus }
      : nextAppointment;
  const showStartTravel =
    enableDevTravelTest ||
    (effectiveAppointment?.scheduledTime
      ? shouldShowStartTravel(
          effectiveAppointment.scheduledTime,
          now,
          effectiveAppointment.status
        )
      : false);
  const normalizedAppointmentStatus = normalizeStatus(
    effectiveAppointment?.status
  );
  const showTravelActions = [
    "traveling",
    "travel_started",
    "en_route",
    "on_the_way",
    "checked_in",
  ].includes(normalizedAppointmentStatus);
  const showCurrentJob = ["checked_in", "checkup_adjustment_pending"].includes(
    normalizedAppointmentStatus
  );
  const showInProgressJob = normalizedAppointmentStatus === "in_progress";
  const showPendingReportJob = normalizedAppointmentStatus === "pending_report";
  const showCompletedServiceJob = ["completed", "reviewed"].includes(
    normalizedAppointmentStatus
  );
  const showReviewedServiceJob =
    showCompletedServiceJob && Boolean(effectiveAppointment?.review);
  const visiblePendingReports = pendingReports.filter(
    (appointment) =>
      !effectiveAppointment ||
      Number(appointment.id) !== Number(effectiveAppointment.id)
  );
  const visibleReportInteractions = reportInteractions.filter(
    (appointment) =>
      !effectiveAppointment ||
      Number(appointment.id) !== Number(effectiveAppointment.id)
  );

  const handleStartTravel = async () => {
    if (!effectiveAppointment?.id || isStartingTravel || !showStartTravel)
      return;

    const bookingId = Number(effectiveAppointment.id);
    if (!Number.isFinite(bookingId)) return;

    try {
      if (enableDevTravelTest) {
        setDevTravelStatus("traveling");
        toast.success("Travel started");
        return;
      }
      await startTravel(bookingId);
      toast.success("Travel started");
    } catch (error) {
      console.error("Failed to start travel:", error);
      toast.error("Failed to start travel");
    }
  };

  const handleCancelTravel = async (data: CancelAppointmentFormData) => {
    if (!effectiveAppointment?.id || isCancelingTravel) return;

    const bookingId = Number(effectiveAppointment.id);
    if (!Number.isFinite(bookingId)) return;

    try {
      if (enableDevTravelTest) {
        setDevTravelStatus("");
        toast.success("Appointment canceled");
        setIsCancelAppointmentModalOpen(false);
        return;
      }
      await cancelTravel(bookingId, data);
      toast.success("Appointment canceled");
      setIsCancelAppointmentModalOpen(false);
    } catch (error) {
      console.error("Failed to cancel appointment:", error);
      toast.error("Failed to cancel appointment");
    }
  };

  const handleCheckIn = async () => {
    if (!effectiveAppointment?.id || isCheckingIn) return;
    const bookingId = Number(effectiveAppointment.id);
    if (!Number.isFinite(bookingId)) return;
    try {
      if (enableDevTravelTest) {
        setDevTravelStatus("checked_in");
        return;
      }
      await checkIn(bookingId);
    } catch (error) {
      console.error("Failed to check in:", error);
      toast.error("Failed to check in");
    }
  };

  const handleStartGrooming = async () => {
    if (
      !effectiveAppointment?.id ||
      isStartingGrooming ||
      normalizedAppointmentStatus !== "checked_in"
    )
      return;

    const bookingId = Number(effectiveAppointment.id);
    if (!Number.isFinite(bookingId)) return;

    try {
      if (enableDevTravelTest) {
        setDevTravelStatus("in_progress");
        toast.success("Service started");
        return;
      }
      await startGrooming(bookingId);
      toast.success("Service started");
    } catch (error) {
      console.error("Failed to start grooming:", error);
      toast.error(getInvitationErrorMessage(error, "Failed to start service"));
    }
  };

  const handleCompleteService = async () => {
    if (
      !effectiveAppointment?.id ||
      isCompletingService ||
      normalizedAppointmentStatus !== "in_progress"
    )
      return;

    const bookingId = Number(effectiveAppointment.id);
    if (!Number.isFinite(bookingId)) return;

    try {
      if (enableDevTravelTest) {
        setDevTravelStatus("");
        toast.success("Service completed");
        return;
      }
      await completeService(bookingId);
      toast.success("Service completed");
    } catch (error) {
      console.error("Failed to complete service:", error);
      toast.error("Failed to complete service");
    }
  };

  const handleTerminateService = async (data: TerminateServiceIn) => {
    if (
      !effectiveAppointment?.id ||
      isTerminatingService ||
      normalizedAppointmentStatus !== "in_progress"
    )
      return;

    const bookingId = Number(effectiveAppointment.id);
    if (!Number.isFinite(bookingId)) return;

    try {
      if (enableDevTravelTest) {
        setDevTravelStatus("");
        setIsTerminateServiceOpen(false);
        toast.success("Service terminated");
        return;
      }
      await terminateService(bookingId, data);
      setIsTerminateServiceOpen(false);
      toast.success("Service terminated");
    } catch (error) {
      console.error("Failed to terminate service:", error);
      toast.error("Failed to terminate service");
    }
  };

  const handleConfirmOriginalTime = async (
    request: BookingRequest,
    confirmedTime: BookingRequestDecisionTimeOption
  ) => {
    if (!request.invitationId || !Number.isFinite(request.invitationId)) {
      toast.error("Missing booking invitation");
      return;
    }

    try {
      await decideGroomerInvitation(request.invitationId, {
        action: "confirm_original_time",
        confirmed_time: confirmedTime,
        note: "",
      });
      setBookingRequestSuccessAlert("confirm");
      fetchPendingBookingRequests().catch((refreshError) => {
        console.error(
          "Failed to refresh pending booking requests:",
          refreshError
        );
      });
    } catch (error) {
      console.error("Failed to confirm booking invitation:", error);
      toast.error(
        getInvitationErrorMessage(error, "Failed to confirm appointment")
      );
      throw error;
    }
  };

  const handleProposeNewTime = async (
    request: BookingRequest,
    timeOptions: BookingRequestDecisionTimeOption[]
  ) => {
    if (!request.invitationId || !Number.isFinite(request.invitationId)) {
      toast.error("Missing booking invitation");
      return;
    }

    try {
      await decideGroomerInvitation(request.invitationId, {
        action: "propose_new_time",
        time_options: timeOptions,
        note: "",
      });
      setBookingRequestSuccessAlert("propose");
      fetchPendingBookingRequests().catch((refreshError) => {
        console.error(
          "Failed to refresh pending booking requests:",
          refreshError
        );
      });
    } catch (error) {
      console.error("Failed to propose new time:", error);
      toast.error(
        getInvitationErrorMessage(error, "Failed to propose new time")
      );
      throw error;
    }
  };

  const handleDeclineBookingRequest = async (request: BookingRequest) => {
    if (!request.invitationId || !Number.isFinite(request.invitationId)) {
      toast.error("Missing booking invitation");
      return;
    }

    try {
      await decideGroomerInvitation(request.invitationId, {
        action: "decline",
        note: "",
      });
      toast.success("Appointment passed");
      await fetchPendingBookingRequests();
    } catch (error) {
      console.error("Failed to pass booking invitation:", error);
      toast.error(
        getInvitationErrorMessage(error, "Failed to pass appointment")
      );
      throw error;
    }
  };

  const handleReplyToReportReview = async (reviewId: number, reply: string) => {
    try {
      await replyGroomerReview(reviewId, reply);
      toast.success("Reply sent");
      await fetchDashboard();
    } catch (error) {
      console.error("Failed to reply to report review:", error);
      toast.error("Failed to send reply");
      throw error;
    }
  };

  const showInitialLoading = isLoadingDashboard && !hasLoadedDashboard;
  return (
    <div className="min-h-[calc(100vh-64px)] w-full bg-[#633479] px-[calc(20*var(--px393))] pb-[calc(112*var(--px393))] pt-[calc(8*var(--px393))] sm:px-5 sm:pb-28 sm:pt-2">
      <AccountContentContainer>
        <div className="space-y-3.5">
          <div className="flex items-center gap-4">
            <h1 className="font-comfortaa text-[20px] font-bold leading-[22px] text-white">
              Dashboard
            </h1>
            <IdentitySwitchAction
              mode="groomer"
              targetPath="/account/dashboard"
              className="ml-auto flex items-center"
              controlClassName="flex items-center gap-3"
              labelClassName="cursor-pointer font-comfortaa text-[14px] font-bold leading-[22px] text-[#FFF7ED]"
              switchClassName="cursor-pointer data-[state=checked]:border-[#DE6A07] data-[state=checked]:bg-[#DE6A07]"
              labelFirst
            />
          </div>

          {bookingRequestSuccessAlert ? (
            <BookingRequestSuccessAlert
              kind={bookingRequestSuccessAlert}
              onScheduleClick={() => navigate("/groomer/my-work")}
            />
          ) : null}

          {showInitialLoading ? (
            <PageLoadingCard label="Loading dashboard..." />
          ) : (
            <>
              {effectiveAppointment && showReviewedServiceJob ? (
                <ReviewedServiceCard
                  appointment={effectiveAppointment}
                  onAddQuickReview={() =>
                    navigate(`/groomer/account/performance?reviewId=${effectiveAppointment.review?.id}`, { state: { from: "/groomer/dashboard" } })
                  }
                />
              ) : effectiveAppointment && showPendingReportJob ? (
                <CompletedServiceCard
                  appointment={effectiveAppointment}
                  isPendingReport
                  onFillReport={() =>
                    navigate(
                      `/groomer/bookings/${effectiveAppointment.id}/photo-health-inspection`
                    )
                  }
                />
              ) : effectiveAppointment && showCompletedServiceJob ? (
                <CompletedServiceCard
                  appointment={effectiveAppointment}
                  onAddQuickReview={() =>
                    toast("Waiting for the client's review.")
                  }
                  onFillReport={() =>
                    navigate(
                      `/groomer/bookings/${effectiveAppointment.id}/photo-health-inspection`
                    )
                  }
                />
              ) : effectiveAppointment && showInProgressJob ? (
                <InProgressJobCard
                  appointment={effectiveAppointment}
                  isCompletingService={isCompletingService}
                  onCompleteService={handleCompleteService}
                  onTerminateService={() => setIsTerminateServiceOpen(true)}
                />
              ) : effectiveAppointment && showCurrentJob ? (
                <>
                  {effectiveAppointment.hasCheckUp ? (
                    <PackageAndAddonCard
                      appointment={effectiveAppointment}
                      onModify={() => setIsCheckUpOpen(true)}
                    />
                  ) : null}
                  <CurrentJobCard
                    appointment={effectiveAppointment}
                    isStartingGrooming={isStartingGrooming}
                    onCheckUp={() => setIsCheckUpOpen(true)}
                    onStartGrooming={handleStartGrooming}
                  />
                  {!effectiveAppointment.hasCheckUp ? (
                    <TotalEstimationCard
                      appointment={effectiveAppointment}
                      plain
                    />
                  ) : null}
                </>
              ) : effectiveAppointment && showTravelActions ? (
                <>
                  <TravelMapCard
                    appointment={effectiveAppointment}
                    isCheckingIn={isCheckingIn}
                    isCancelingTravel={isCancelingTravel}
                    onCheckIn={handleCheckIn}
                    onCancelTravel={() => setIsCancelAppointmentModalOpen(true)}
                  />
                  <TotalEstimationCard appointment={effectiveAppointment} />
                </>
              ) : effectiveAppointment ? (
                <AppointmentSummaryCard
                  appointment={effectiveAppointment}
                  showStartTravel={showStartTravel}
                  isStartingTravel={isStartingTravel}
                  onViewHealthDetails={() =>
                    navigate(
                      `/groomer/bookings/${effectiveAppointment.id}/health-details`
                    )
                  }
                  onStartTravel={handleStartTravel}
                />
              ) : null}

              {visiblePendingReports.map((appointment) => (
                <CompletedServiceCard
                  key={`pending-report-${appointment.id}`}
                  appointment={appointment}
                  isPendingReport
                  onFillReport={() =>
                    navigate(
                      `/groomer/bookings/${appointment.id}/photo-health-inspection`
                    )
                  }
                />
              ))}

              {visibleReportInteractions.map((appointment) => (
                <HealthReportInteractionCard
                  key={`health-report-${appointment.id}`}
                  appointment={appointment}
                  onReply={handleReplyToReportReview}
                />
              ))}

              {bookingRequests.length > 0 ? (
                <BookingRequestCard
                  requests={bookingRequests}
                  onConfirmOriginalTime={handleConfirmOriginalTime}
                  onProposeNewTime={handleProposeNewTime}
                  onDecline={handleDeclineBookingRequest}
                />
              ) : null}

              <DailyGoalProgressCard dailyGoal={dailyGoal} />

              <div className="grid grid-cols-2 gap-3">
                <DashboardMetricCard
                  icon="logo-mark"
                  value={metrics.partnerScore}
                  label="Mutopia partner score"
                  onClick={() => navigate("/groomer/account/performance", { state: { from: "/groomer/dashboard" } })}
                />
                <DashboardMetricCard
                  icon="star-2"
                  value={metrics.rating}
                  label="Rating & review"
                  onClick={() => navigate("/groomer/account/performance?section=reviews", { state: { from: "/groomer/dashboard" } })}
                />
              </div>
            </>
          )}
        </div>
      </AccountContentContainer>
      <GroomerCheckUpModal
        open={isCheckUpOpen}
        appointment={effectiveAppointment}
        onClose={() => setIsCheckUpOpen(false)}
        onSubmitted={(payload) => {
          applyCheckUpCheckoutPreview(payload);
          if (payload.result.status === "client_confirmation_required" && !payload.result.display_items) {
            fetchDashboard().catch((error) => {
              console.error("Failed to refresh check-up adjustment:", error);
            });
          }
        }}
      />
      <CancelAppointmentModal
        open={isCancelAppointmentModalOpen}
        isSubmitting={isCancelingTravel}
        onClose={() => setIsCancelAppointmentModalOpen(false)}
        onSubmit={handleCancelTravel}
      />
      <ServiceTerminationModal
        open={isTerminateServiceOpen}
        isSubmitting={isTerminatingService}
        onClose={() => setIsTerminateServiceOpen(false)}
        onSubmit={handleTerminateService}
      />
    </div>
  );
}
