// src/pages/BookingPage.tsx
import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { StepIndicator } from "../../components/booking/StepIndicator";
import { SessionCard } from "../../components/booking/SessionCard";
import { SlotPicker } from "../../components/booking/SlotPicker";
import { BookingSuccess } from "../../components/booking/BookingSuccess";
import { useSessions, useCreateBooking } from "../../hooks/useBooking";
import { useToast } from "../../components/ui/Toast";
import { extractError } from "../../api/axios";
import { useTranslation } from "react-i18next";
import { isArabic } from "../../i18n";
import type { TherapySession, GeneratedSlot, MedicalForm } from "../../types";

type Option = { id: string; label: string };

// ─── Session type detection ───────────────────────────────────
// نحدد نوع الجلسة بناءً على اسمها
type SessionCategory = "rehab" | "general";

function getSessionCategory(session: TherapySession | null): SessionCategory {
  if (!session) return "general";
  const name = (session.name_ar + " " + session.name).toLowerCase();
  const rehabKeywords = ["تأهيل", "إصابة", "اصابة", "rehab", "injury", "sport"];
  return rehabKeywords.some((k) => name.includes(k)) ? "rehab" : "general";
}

// ─── Extended form type ───────────────────────────────────────
interface ExtendedMedicalForm extends MedicalForm {
  rehab_timing: "before" | "after" | "";
  gender: "male" | "female" | "";
  blood_thinner: boolean;
}

// الشكل الابتدائي الفارغ — يُستخدم للتهيئة وإعادة التعيين
const EMPTY_MED_FORM: ExtendedMedicalForm = {
  complaints: [],
  conditions: [],
  goals: [],
  pain_level: "",
  injury_location: "",
  notes: "",
  rehab_timing: "",
  gender: "",
  blood_thinner: false,
  blood_thinners: "",
};

// ─── LoadingSkeleton ─────────────────────────────────────────
function LoadingSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3">
      {Array(rows)
        .fill(0)
        .map((_, i) => (
          <div key={i} className="h-24 rounded-2xl bg-[#E6EDF7] dark:bg-[#13305A] animate-pulse" />
        ))}
    </div>
  );
}

function CheckChip({
  label,
  checked,
  onToggle,
}: {
  label: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-all active:scale-95
        ${
          checked
            ? "bg-[#3A77B5]/15 border-[#3A77B5]/50 text-[#184890] dark:text-[#6E9CD2]"
            : "bg-[#F2F7FC] dark:bg-[#0F2E5C] border-[#DEE9F5] dark:border-[#143C75] text-[#5A6A85] dark:text-[#9DB6D6] hover:border-[#3A77B5]/50"
        }`}
    >
      {checked && "✓ "}
      {label}
    </button>
  );
}

function RadioOption({
  label,
  value,
  current,
  onChange,
}: {
  label: string;
  value: string;
  current: string;
  onChange: (v: string) => void;
}) {
  const selected = current === value;
  return (
    <button
      type="button"
      onClick={() => onChange(value)}
      className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border text-sm font-semibold transition-all active:scale-95 flex-1
        ${
          selected
            ? "bg-[#3A77B5]/15 border-[#3A77B5]/50 text-[#184890] dark:text-[#6E9CD2]"
            : "bg-[#F2F7FC] dark:bg-[#0F2E5C] border-[#DEE9F5] dark:border-[#143C75] text-[#5A6A85] dark:text-[#9DB6D6] hover:border-[#3A77B5]/50"
        }`}
    >
      <div
        className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all
        ${selected ? "border-[#3A77B5]" : "border-[#C0D2EA] dark:border-[#3E5F8A]"}`}
      >
        {selected && <div className="w-2 h-2 rounded-full bg-[#3A77B5]" />}
      </div>
      {label}
    </button>
  );
}

function Toggle({
  label,
  desc,
  checked,
  onChange,
}: {
  label: string;
  desc?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div
      className={`flex items-center justify-between gap-4 p-4 rounded-xl border transition-all
      ${checked ? "bg-red-500/8 border-red-500/25" : "bg-[#F2F7FC] dark:bg-[#0F2E5C] border-[#DEE9F5] dark:border-[#143C75]"}`}
    >
      <div>
        <p className="text-sm font-semibold text-[#0E2A56] dark:text-[#E8F0FB]">{label}</p>
        {desc && <p className="text-xs text-[#5A6A85] dark:text-[#9DB6D6] mt-0.5">{desc}</p>}
      </div>
      <button
        type="button"
        onClick={() => onChange(!checked)}
        className={`relative w-12 h-6 rounded-full transition-all duration-300 flex-shrink-0
          ${checked ? "bg-red-500" : "bg-[#C0D2EA] dark:bg-[#3E5F8A]"}`}
      >
        <span
          className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-all duration-300
          ${checked ? "right-1" : "left-1"}`}
        />
      </button>
    </div>
  );
}

// ─── FormSection label ────────────────────────────────────────
function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="text-xs text-[#5A6A85] dark:text-[#9DB6D6] mb-3 font-semibold">{children}</p>;
}

// ─────────────────────────────────────────────────────────────
// Medical Form — يتغير حسب نوع الجلسة
// ─────────────────────────────────────────────────────────────
function MedicalFormStep({
  form,
  onChange,
  category,
}: {
  form: ExtendedMedicalForm;
  onChange: <K extends keyof ExtendedMedicalForm>(
    field: K,
    val: ExtendedMedicalForm[K],
  ) => void;
  category: SessionCategory;
}) {
  const { t } = useTranslation();
  const isRehab = category === "rehab";

  const lists = t("booking.lists", { returnObjects: true }) as {
    rehabComplaints: Option[];
    generalComplaints: Option[];
    conditions: Option[];
    goalsRehab: Option[];
    goalsGeneral: Option[];
  };
  const complaints = isRehab ? lists.rehabComplaints : lists.generalComplaints;
  const goals = isRehab ? lists.goalsRehab : lists.goalsGeneral;

  const toggle = (field: "complaints" | "conditions" | "goals", id: string) => {
    const current = form[field] as string[];
    onChange(
      field,
      current.includes(id) ? current.filter((x) => x !== id) : [...current, id],
    );
  };

  return (
    <div className="space-y-6">
      {/* ── نوع الجلسة badge ── */}
      <div
        className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold
        ${
          isRehab
            ? "bg-[#3A77B5]/10 border-[#3A77B5]/25 text-[#184890] dark:text-[#6E9CD2]"
            : "bg-[#184890]/10 border-[#184890]/25 text-[#184890] dark:text-[#6E9CD2]"
        }`}
      >
        <span>{isRehab ? "🦾" : "💆"}</span>
        <span>
          {isRehab
            ? t("booking.medical.rehabBadge")
            : t("booking.medical.generalBadge")}
        </span>
      </div>

      {/* ── الجنس (مشترك) ── */}
      <div>
        <SectionLabel>{t("booking.medical.gender")}</SectionLabel>
        <div className="flex gap-3">
          <RadioOption
            label={t("booking.medical.male")}
            value="male"
            current={form.gender}
            onChange={(v) => onChange("gender", v as "male" | "female" | "")}
          />
          <RadioOption
            label={t("booking.medical.female")}
            value="female"
            current={form.gender}
            onChange={(v) => onChange("gender", v as "male" | "female" | "")}
          />
        </div>
      </div>

      {/* ── الشكوى — تتغير حسب الجلسة ── */}
      <div>
        <SectionLabel>
          {isRehab
            ? t("booking.medical.complaintsRehab")
            : t("booking.medical.complaintsGeneral")}
        </SectionLabel>
        <div className="flex flex-wrap gap-2">
          {complaints.map((o) => (
            <CheckChip
              key={o.id}
              label={o.label}
              checked={form.complaints.includes(o.id)}
              onToggle={() => toggle("complaints", o.id)}
            />
          ))}
        </div>
      </div>

      {/* ── قبل/بعد العملية — فقط للتأهيل ── */}
      {isRehab && (
        <div>
          <SectionLabel>{t("booking.medical.rehabTiming")}</SectionLabel>
          <div className="flex gap-3">
            <RadioOption
              label={t("booking.medical.beforeOp")}
              value="before"
              current={form.rehab_timing}
              onChange={(v) =>
                onChange("rehab_timing", v as "before" | "after" | "")
              }
            />
            <RadioOption
              label={t("booking.medical.afterOp")}
              value="after"
              current={form.rehab_timing}
              onChange={(v) =>
                onChange("rehab_timing", v as "before" | "after" | "")
              }
            />
          </div>
          {form.rehab_timing && (
            <p
              className={`text-xs mt-2 px-3 py-2 rounded-lg border ${
                form.rehab_timing === "before"
                  ? "text-[#184890] dark:text-[#6E9CD2] bg-[#3A77B5]/10 border-[#3A77B5]/25"
                  : "text-[#184890] dark:text-[#6E9CD2] bg-[#184890]/10 border-[#184890]/25"
              }`}
            >
              {form.rehab_timing === "before"
                ? t("booking.medical.beforeHint")
                : t("booking.medical.afterHint")}
            </p>
          )}
        </div>
      )}

      {/* ── التاريخ المرضي (مشترك) ── */}
      <div>
        <SectionLabel>{t("booking.medical.conditions")}</SectionLabel>
        <div className="flex flex-wrap gap-2">
          {lists.conditions.map((o) => (
            <CheckChip
              key={o.id}
              label={o.label}
              checked={form.conditions.includes(o.id)}
              onToggle={() => toggle("conditions", o.id)}
            />
          ))}
        </div>
      </div>

      {/* ── سيولة الدم (مشترك) ── */}
      <Toggle
        label={t("booking.medical.bloodThinner")}
        desc={t("booking.medical.bloodThinnerDesc")}
        checked={form.blood_thinner}
        onChange={(v) => onChange("blood_thinner", v)}
      />
      {form.blood_thinner && (
        <div className="flex gap-3 bg-red-500/10 border border-red-500/25 rounded-xl px-4 py-3 text-xs text-red-400 leading-relaxed">
          <span className="flex-shrink-0">⚠️</span>
          <span>{t("booking.medical.bloodThinnerWarning")}</span>
        </div>
      )}

      {/* ── أهداف الجلسة — تتغير حسب الجلسة ── */}
      <div>
        <SectionLabel>{t("booking.medical.goals")}</SectionLabel>
        <div className="flex flex-wrap gap-2">
          {goals.map((o) => (
            <CheckChip
              key={o.id}
              label={o.label}
              checked={form.goals.includes(o.id)}
              onToggle={() => toggle("goals", o.id)}
            />
          ))}
        </div>
      </div>

      {/* ── مستوى الألم + مكان الإصابة ── */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs text-[#5A6A85] dark:text-[#9DB6D6] mb-2 block">
            {t("booking.medical.painLevel")}
          </label>
          <select
            value={form.pain_level}
            onChange={(e) => onChange("pain_level", e.target.value)}
            className="er-field"
          >
            <option value="">{t("booking.medical.choose")}</option>
            <option value="3">{t("booking.medical.painMild")}</option>
            <option value="5">{t("booking.medical.painModerate")}</option>
            <option value="10">{t("booking.medical.painSevere")}</option>
          </select>
        </div>
        <div>
          <label className="text-xs text-[#5A6A85] dark:text-[#9DB6D6] mb-2 block">
            {isRehab
              ? t("booking.medical.injuryAreaRehab")
              : t("booking.medical.painPlace")}
          </label>
          <input
            value={form.injury_location}
            onChange={(e) => onChange("injury_location", e.target.value)}
            placeholder={
              isRehab
                ? t("booking.medical.injuryPlaceholderRehab")
                : t("booking.medical.painPlaceholder")
            }
            className="er-field"
          />
        </div>
      </div>

      <div>
        <label className="text-xs text-[#5A6A85] dark:text-[#9DB6D6] mb-2 block">
          {t("booking.medical.notes")}
        </label>
        <textarea
          value={form.notes}
          onChange={(e) => onChange("notes", e.target.value)}
          rows={3}
          placeholder={t("booking.medical.notesPlaceholder")}
          className="er-field resize-none"
        />
      </div>
    </div>
  );
}

// ─── Summary Step ─────────────────────────────────────────────
// ملخص مدمج يظهر أعلى خطوة البيانات — بدل صفحة مراجعة منفصلة
function BookingSummary({
  session,
  slot,
  date,
  medForm,
  category,
}: {
  session: TherapySession | null;
  slot: GeneratedSlot | null;
  date: string;
  medForm: ExtendedMedicalForm;
  category: SessionCategory;
}) {
  const { t, i18n } = useTranslation();
  const isAr = isArabic(i18n.language);

  const deadline = new Date();
  deadline.setDate(deadline.getDate() + 7);
  const deadlineStr = deadline.toLocaleDateString(isAr ? "ar-EG" : "en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const lists = t("booking.lists", { returnObjects: true }) as {
    rehabComplaints: Option[];
    generalComplaints: Option[];
  };
  const complaints =
    category === "rehab" ? lists.rehabComplaints : lists.generalComplaints;

  const sessionName = session
    ? ((isAr ? session.name_ar : session.name) || session.name_ar)
    : undefined;

  const rows = [
    { label: t("booking.summary.service"), val: sessionName },
    { label: t("booking.summary.date"), val: date },
    { label: t("booking.summary.time"), val: slot?.start_time?.slice(0, 5) },
    {
      label: t("booking.summary.price"),
      val: session ? `${session.price} ${t("common.currency")}` : undefined,
    },
    {
      label: t("booking.summary.gender"),
      val:
        medForm.gender === "male"
          ? t("booking.summary.male")
          : medForm.gender === "female"
            ? t("booking.summary.female")
            : undefined,
    },
    {
      label: t("booking.summary.rehab"),
      val:
        medForm.rehab_timing === "before"
          ? t("booking.summary.beforeOp")
          : medForm.rehab_timing === "after"
            ? t("booking.summary.afterOp")
            : undefined,
    },
    {
      label: t("booking.summary.bloodThinner"),
      val: medForm.blood_thinner ? t("booking.summary.bloodThinnerYes") : undefined,
    },
    { label: t("booking.summary.painLevel"), val: medForm.pain_level || undefined },
    { label: t("booking.summary.painPlace"), val: medForm.injury_location || undefined },
  ].filter((r) => r.val);

  return (
    <div className="space-y-3">
      {/* ملخص الحجز */}
      <div className="bg-[#3A77B5]/8 border border-[#3A77B5]/25 rounded-2xl p-4 space-y-2.5">
        <p className="text-xs font-black text-[#184890] dark:text-[#6E9CD2]">{t("booking.summary.title")}</p>
        {rows.map((r) => (
          <div key={r.label} className="flex justify-between text-sm gap-3">
            <span className="text-[#5A6A85] dark:text-[#9DB6D6] text-xs">{r.label}</span>
            <span className="text-[#0E2A56] dark:text-[#E8F0FB] font-semibold">{r.val}</span>
          </div>
        ))}

        {medForm.complaints.length > 0 && (
          <div className="pt-1 border-t border-[#DEE9F5] dark:border-[#143C75]">
            <p className="text-xs text-[#5A6A85] dark:text-[#9DB6D6] mb-1.5">
              {category === "rehab"
                ? t("booking.summary.complaintsRehab")
                : t("booking.summary.complaintsGeneral")}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {medForm.complaints.map((c) => {
                const found = complaints.find((x) => x.id === c);
                return (
                  <span
                    key={c}
                    className="px-2 py-1 bg-[#E9F0F9] dark:bg-[#13305A] border border-[#DEE9F5] dark:border-[#143C75] rounded-lg text-xs text-[#5A6A85] dark:text-[#9DB6D6]"
                  >
                    {found?.label ?? c}
                  </span>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* تنبيه الدفع */}
      <div className="bg-amber-500/10 border-2 border-amber-500/40 rounded-2xl p-4 space-y-3">
        <div className="flex items-center gap-2">
          <span className="text-xl">💳</span>
          <p className="text-sm font-black text-amber-600 dark:text-amber-400">
            {t("booking.summary.paymentTitle")}
          </p>
        </div>
        <div className="bg-amber-500/15 rounded-xl px-4 py-3">
          <p className="text-sm text-[#0E2A56] dark:text-[#E8F0FB] font-bold text-center">
            {t("booking.summary.transferAmount")}{" "}
            <span className="text-amber-600 dark:text-amber-400 text-lg font-black">100 {t("common.currency")}</span>
          </p>
          <p className="text-xs text-[#5A6A85] dark:text-[#9DB6D6] text-center mt-1">
            {t("booking.summary.depositNote")}
          </p>
        </div>
        <div className="space-y-1.5 text-xs text-[#5A6A85] dark:text-[#9DB6D6]">
          <div className="flex items-center gap-2">
            <span>📱</span>
            <span>
              {t("booking.summary.walletNumber")}:{" "}
              <span className="text-[#0E2A56] dark:text-[#E8F0FB] font-bold" dir="ltr">٠١٠٠٤٦٥٥٧٨٣</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span>🏦</span>
            <span>
              {t("booking.summary.network")}: <span className="text-[#0E2A56] dark:text-[#E8F0FB] font-bold">Vodafone Cash</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span>📅</span>
            <span>
              {t("booking.summary.deadline")}:{" "}
              <span className="text-amber-600 dark:text-amber-400 font-bold">{deadlineStr}</span>
            </span>
          </div>
        </div>
        <div className="flex gap-2 bg-red-500/10 border border-red-500/20 rounded-xl p-2.5 text-xs text-red-400">
          <span>⚠️</span>
          <span>{t("booking.summary.cancelWarning")}</span>
        </div>
      </div>
    </div>
  );
}

// ─── MAIN PAGE ────────────────────────────────────────────────
export default function BookingPage() {
  const { t, i18n } = useTranslation();
  const isAr = isArabic(i18n.language);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const preselectedId = searchParams.get("session");
  const [step, setStep] = useState<number>(0);
  const [selectedSession, setSelectedSession] = useState<TherapySession | null>(
    null,
  );
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [selectedSlot, setSelectedSlot] = useState<GeneratedSlot | null>(null);
  const [medForm, setMedForm] = useState<ExtendedMedicalForm>(EMPTY_MED_FORM);

  const {
    sessions,
    loading: loadingSessions,
    error: sessionsErr,
    fetch: fetchSessions,
  } = useSessions();
  const {
    booking,
    loading: submitting,
    create,
  } = useCreateBooking();
  const { toast } = useToast();
  const notifiedInvalidRef = useRef(false);

  // تحديد نوع الجلسة تلقائياً
  const sessionCategory = getSessionCategory(selectedSession);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  // ── تحديد الخدمة تلقائياً عند القدوم من الخارج (/booking?session=ID) ──
  useEffect(() => {
    if (!preselectedId) return;
    if (loadingSessions || sessions.length === 0) return;

    const found = sessions.find((s) => String(s.id) === preselectedId);
    if (found) {
      setSelectedSession(found);
      setStep(1); // نخطي خطوة اختيار الخدمة لأنها محددة مسبقاً
    } else if (!notifiedInvalidRef.current) {
      notifiedInvalidRef.current = true;
      toast(t("booking.invalidSessionToast"), "warning");
    }
    // إزالة الباراميتر من الرابط حتى لا يتكرر التخطي عند إعادة التحميل
    if (searchParams.get("session")) {
      setSearchParams({}, { replace: true });
    }
  }, [preselectedId, sessions, loadingSessions, searchParams, setSearchParams, toast]);

  // إعادة تعيين الشكاوى والأهداف لما تتغير الجلسة
  // عشان لا تبقى شكوى من نوع تأهيل في جلسة حجامة
  useEffect(() => {
    setMedForm((f) => ({ ...f, complaints: [], goals: [], rehab_timing: "" }));
  }, [selectedSession]);

  const updateMed = <K extends keyof ExtendedMedicalForm>(
    field: K,
    val: ExtendedMedicalForm[K],
  ) => setMedForm((f) => ({ ...f, [field]: val }));

  const canNext = (): boolean => {
    if (step === 0) return !!selectedSession;
    if (step === 1) return !!selectedSlot;
    return true;
  };

  // ── التحقق من الخطوة الحالية: رسالة واضحة تُعرض في التوستر ──
  const stepValidation = (): string | null => {
    if (step === 0 && !selectedSession) return t("booking.validation.service");
    if (step === 1 && !selectedSlot) return t("booking.validation.slot");
    if (step === 2) {
      if (!medForm.gender) return t("booking.validation.gender");
      if (sessionCategory === "rehab" && !medForm.rehab_timing)
        return t("booking.validation.rehabTiming");
    }
    return null;
  };

  const handleNext = () => {
    const msg = stepValidation();
    if (msg) {
      toast(msg, "error");
      return;
    }
    setStep((s) => Math.min(s + 1, steps.length - 1));
  };

  const handleBack = () => setStep((s) => Math.max(s - 1, 0));

  const handleSubmit = async () => {
    if (submitting) return;

    const msg = stepValidation();
    if (msg) {
      toast(msg, "error");
      return;
    }
    if (!selectedSession || !selectedSlot) return;

    try {
      await create({
        therapy_session_id: selectedSession.id,
        appointment_start: selectedSlot.start_time.slice(0, 5),
        appointment_date: selectedSlot.date,
        complaints: medForm.complaints,
        conditions: medForm.conditions,
        goals: medForm.goals,
        pain_level: medForm.pain_level || undefined,
        injury_location: medForm.injury_location || undefined,
        notes: medForm.notes || undefined,
        gender: medForm.gender || undefined,
        rehab_timing: medForm.rehab_timing || undefined,
        blood_thinner: medForm.blood_thinner,
      });
      toast(t("booking.createdToast"), "success");
      setStep(3);
    } catch (err) {
      toast(extractError(err), "error");
    }
  };

  const handleReset = () => {
    setStep(0);
    setSelectedSession(null);
    setSelectedDate("");
    setSelectedSlot(null);
    setMedForm(EMPTY_MED_FORM);
  };

  const steps = t("booking.steps", { returnObjects: true }) as string[];
  const stepTitles = [
    t("booking.titles.service"),
    t("booking.titles.slot"),
    t("booking.titles.details"),
  ];

  if (step === 3) {
    return (
      <div className="er-page flex items-center justify-center p-4">
        <div className="w-full max-w-md er-card rounded-3xl overflow-hidden">
          <BookingSuccess
            booking={booking}
            onNewBooking={handleReset}
            onViewBookings={() => navigate("/profile")}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="er-page flex items-center justify-center p-4">
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 right-1/4 w-96 h-96 rounded-full bg-[#3A77B5]/10 blur-3xl" />
        <div className="absolute bottom-1/4 left-1/4 w-64 h-64 rounded-full bg-[#184890]/10 blur-3xl" />
      </div>

      <div className="relative w-full max-w-lg">
        <div className="er-card rounded-3xl overflow-hidden shadow-2xl">
          {/* Header */}
          <div className="px-6 pt-7 pb-0">
            <div className="flex items-center gap-3 mb-1">
              {step > 0 && (
                <button
                  onClick={handleBack}
                  className="w-8 h-8 rounded-xl bg-[#F2F7FC] dark:bg-[#0F2E5C] border border-[#DEE9F5] dark:border-[#143C75] flex items-center justify-center text-[#6B7F9E] dark:text-[#7A93B8] hover:text-[#0E2A56] dark:hover:text-[#E8F0FB] hover:border-[#3A77B5]/50 transition-all text-sm"
                >
                  →
                </button>
              )}
              <div>
                <h1 className="text-lg font-black text-[#0E2A56] dark:text-[#E8F0FB]">
                  {stepTitles[step]}
                </h1>
                <p className="text-xs text-[#5A6A85] dark:text-[#9DB6D6] mt-0.5">
                  {t("booking.stepOf", { current: step + 1, total: steps.length })}
                </p>
              </div>
            </div>
            <div className="h-1 bg-[#E6EDF7] dark:bg-[#13305A] rounded-full mt-4 mb-1 overflow-hidden">
              <div
                className="h-full bg-gradient-to-l from-[#184890] to-[#3A77B5] rounded-full transition-all duration-500"
                style={{ width: `${((step + 1) / steps.length) * 100}%` }}
              />
            </div>
            <StepIndicator steps={[...steps]} current={step} />
          </div>

          {/* Body */}
          <div className="px-6 pb-6 max-h-[60vh] overflow-y-auto">
            {sessionsErr && (
              <div className="flex items-center justify-between gap-3 bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 text-sm text-red-400 mb-4">
                <span className="leading-relaxed">⚠️ {sessionsErr}</span>
                <button
                  type="button"
                  onClick={fetchSessions}
                  className="text-xs underline hover:no-underline flex-shrink-0"
                >
                  {t("booking.slots.retry")}
                </button>
              </div>
            )}

            {step === 0 && (
              <div className="space-y-3">
                {loadingSessions ? (
                  <LoadingSkeleton rows={4} />
                ) : (
                  sessions.map((s) => (
                    <SessionCard
                      key={s.id}
                      session={s}
                      selected={selectedSession?.id === s.id}
                      onSelect={setSelectedSession}
                    />
                  ))
                )}
              </div>
            )}

            {step === 1 && (
              <SlotPicker
                date={selectedDate}
                onDateChange={(d) => {
                  setSelectedDate(d);
                  setSelectedSlot(null);
                }}
                selectedSlot={selectedSlot}
                onSlotSelect={(s) => {
                  if (s.is_available) setSelectedSlot(s);
                }}
              />
            )}

            {step === 2 && (
              <div className="space-y-5">
                {/* ملخص الحجز + تنبيه الدفع (دمج خطوة المراجعة هنا) */}
                <BookingSummary
                  session={selectedSession}
                  slot={selectedSlot}
                  date={selectedDate}
                  medForm={medForm}
                  category={sessionCategory}
                />
                <div className="pt-1">
                  <SectionLabel>{t("booking.completeData")}</SectionLabel>
                </div>
                <MedicalFormStep
                  form={medForm}
                  onChange={updateMed}
                  category={sessionCategory}
                />
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-6 pb-7 pt-2 border-t border-[#DEE9F5] dark:border-[#143C75]">
            {step < 2 ? (
              <button
                onClick={handleNext}
                disabled={!canNext()}
                className={`w-full py-4 rounded-2xl font-bold text-sm transition-all
                  ${
                    canNext()
                      ? "er-btn"
                      : "bg-[#F2F7FC] dark:bg-[#0F2E5C] text-[#6B7F9E] dark:text-[#7A93B8] cursor-not-allowed border border-[#DEE9F5] dark:border-[#143C75]"
                  }`}
              >
                {t("booking.next")}
              </button>
            ) : (
              <button
                onClick={handleSubmit}
                disabled={submitting}
                className="er-btn w-full py-4 rounded-2xl font-bold text-sm disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {submitting ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                    {t("booking.submitting")}
                  </>
                ) : (
                  t("booking.confirm")
                )}
              </button>
            )}
          </div>
        </div>

        {/* Summary pill */}
        {step > 0 && selectedSession && (
          <div className="mt-3 flex items-center gap-3 bg-[#F2F7FC] dark:bg-[#0F2E5C] border border-[#DEE9F5] dark:border-[#143C75] rounded-2xl px-4 py-3 text-xs text-[#5A6A85] dark:text-[#9DB6D6]">
            <span className="text-base">
              {sessionCategory === "rehab" ? "🦾" : "💆"}
            </span>
            <span className="font-semibold text-[#0E2A56] dark:text-[#E8F0FB]">
              {(isAr ? selectedSession.name_ar : selectedSession.name) || selectedSession.name_ar}
            </span>
            {selectedDate && (
              <>
                <span>·</span>
                <span>{selectedDate}</span>
              </>
            )}
            {selectedSlot && (
              <>
                <span>·</span>
                <span className="text-[#184890] dark:text-[#6E9CD2] font-bold">
                  {selectedSlot.start_time.slice(0, 5)}
                </span>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
