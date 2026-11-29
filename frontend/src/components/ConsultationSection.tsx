// src/sections/ConsultationSection.tsx
import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { consultationService } from "../services/api";

// ─── Types ────────────────────────────────────────────────────
type ConsultType   = "voice" | "chat" | "video";
type ConsultStatus = "pending" | "ans";

interface Consultation {
  id: number;
  type: ConsultType;
  status: ConsultStatus;
  name: string;
  phone: string | null;
  message: string | null;
  doctor_reply: string | null;
  created_at: string;
  updated_at: string;
}

interface FormState {
  name: string;
  phone: string;
  message: string;
}

// ─── Constants ────────────────────────────────────────────────
const TYPE_ICONS: Record<ConsultType, string> = { voice: "📞", chat: "💬", video: "🎥" };

const STATUS_TW: Record<ConsultStatus, string> = {
  pending: "text-amber-600 dark:text-amber-400 bg-amber-500/15 border-amber-500/30",
  ans:     "text-[#184890] dark:text-[#6E9CD2] bg-[#3A77B5]/15 border-[#3A77B5]/30",
};

// ─── Small helpers ────────────────────────────────────────────
const Input = ({
  name, value, onChange, placeholder, type = "text",
}: { name: string; value: string; onChange: React.ChangeEventHandler<HTMLInputElement>; placeholder: string; type?: string }) => (
  <input name={name} value={value} onChange={onChange} type={type} placeholder={placeholder}
    className="er-field" />
);

// ─── Consultation Card ────────────────────────────────────────
function ConsultCard({ c, onDelete }: { c: Consultation; onDelete: (id: number) => void }) {
  const [open, setOpen] = useState(false);
  const { t, i18n } = useTranslation();
  const dateLocale = i18n.language.startsWith("ar") ? "ar-EG" : "en-US";
  const hasReply = !!c.doctor_reply;

  const typeLabels = t("consult.typeLabels", { returnObjects: true }) as Record<ConsultType, string>;

  return (
    <div className={`er-card rounded-2xl overflow-hidden transition-all duration-300
      ${hasReply ? "border-[#3A77B5]/25" : ""}`}>

      {/* Header row */}
      <button onClick={() => setOpen(p => !p)}
        className="w-full flex items-center gap-3 p-4 text-start hover:bg-[#F2F7FC] dark:hover:bg-[#0F2E5C] transition-colors">

        {/* Icon */}
        <div className="w-10 h-10 rounded-xl bg-[#F2F7FC] dark:bg-[#0F2E5C] border border-[#DEE9F5] dark:border-[#143C75] flex items-center justify-center text-xl flex-shrink-0">
          {TYPE_ICONS[c.type] ?? "💬"}
        </div>

        <div className="flex-1 min-w-0 text-start">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[#0E2A56] dark:text-[#E8F0FB] font-bold text-sm">{typeLabels[c.type]}</span>
            <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${STATUS_TW[c.status]}`}>
              {c.status === "ans" ? t("consult.statusAnswered") : t("consult.statusPending")}
            </span>
            {hasReply && !open && (
              <span className="text-[10px] text-[#184890] dark:text-[#6E9CD2] font-semibold animate-pulse">
                {t("consult.newReply")}
              </span>
            )}
          </div>
          <p className="text-xs text-[#6B7F9E] dark:text-[#7A93B8] mt-0.5">
            {new Date(c.created_at).toLocaleDateString(dateLocale, { day:"numeric", month:"long", year:"numeric" })}
          </p>
        </div>

        <span className="text-[#6B7F9E] dark:text-[#7A93B8] text-xs flex-shrink-0">{open ? "▲" : "▼"}</span>
      </button>

      {/* Expandable body */}
      {open && (
        <div className="px-4 pb-4 space-y-3 border-t border-[#DEE9F5] dark:border-[#143C75] pt-3">

          {/* رسالتك */}
          {c.message && (
            <div>
              <p className="text-[10px] text-[#6B7F9E] dark:text-[#7A93B8] mb-1.5 font-semibold">{t("consult.yourMessage")}</p>
              <div className="bg-[#F2F7FC] dark:bg-[#0F2E5C] border border-[#DEE9F5] dark:border-[#143C75] rounded-xl px-3 py-2.5 text-sm text-[#5A6A85] dark:text-[#9DB6D6] leading-relaxed">
                {c.message}
              </div>
            </div>
          )}

          {/* رد الطبيب */}
          {hasReply ? (
            <div>
              <p className="text-[10px] text-[#184890] dark:text-[#6E9CD2] mb-1.5 font-semibold">{t("consult.specialistReply")}</p>
              <div className="bg-[#3A77B5]/10 border border-[#3A77B5]/25 rounded-xl px-3 py-2.5 text-sm text-[#0E2A56] dark:text-[#DEE9F5] leading-relaxed">
                <span className="text-[#184890] dark:text-[#6E9CD2] ml-1">💬</span>
                {c.doctor_reply}
              </div>
              <p className="text-[10px] text-[#6B7F9E] dark:text-[#7A93B8] mt-1.5">
                {t("consult.repliedAt")} {new Date(c.updated_at).toLocaleDateString(dateLocale, { day:"numeric", month:"long" })}
              </p>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/25 rounded-xl px-3 py-2.5">
              <span className="animate-pulse">⏳</span>
              {t("consult.waitingReply")}
            </div>
          )}

          {/* حذف */}
          <div className="flex justify-end pt-1">
            <button onClick={() => onDelete(c.id)}
              className="text-xs text-[#6B7F9E] dark:text-[#7A93B8] hover:text-red-400 transition-colors flex items-center gap-1">
              {t("consult.deleteConsultation")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────
export default function ConsultationSection() {
  const navigate = useNavigate();
  const { t } = useTranslation();

  const options = t("consult.options", { returnObjects: true }) as Record<
    ConsultType,
    { title: string; desc: string; icon: string }
  >;
  const optionList = (Object.keys(options) as ConsultType[]).map((type) => ({
    type,
    ...options[type],
  }));

  const [step,          setStep]          = useState<"select" | "form" | "done">("select");
  const [selectedType,  setSelectedType]  = useState<ConsultType | null>(null);
  const [form,          setForm]          = useState<FormState>({ name:"", phone:"", message:"" });
  const [loading,       setLoading]       = useState(false);
  const [error,         setError]         = useState<string | null>(null);

  const [isLoggedIn,    setIsLoggedIn]    = useState(false);
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [loadingList,   setLoadingList]   = useState(false);
  const [showList,      setShowList]      = useState(false);
  const [deleting,      setDeleting]      = useState<number | null>(null);

  // ── auth check ───────────────────────────────────────────
  useEffect(() => {
    const token = localStorage.getItem("token");
    setIsLoggedIn(!!token);
    if (token) fetchConsultations();
  }, []);

  // ── fetch my consultations ────────────────────────────────
  const fetchConsultations = useCallback(async () => {
    setLoadingList(true);
    try {
      const res = await consultationService.my();
      setConsultations(Array.isArray(res.data) ? res.data : []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingList(false);
    }
  }, [ ]);

  // ── delete ────────────────────────────────────────────────
  const handleDelete = async (id: number) => {
    setDeleting(id);
    try {
      await consultationService.delete(id);
      setConsultations(p => p.filter(c => c.id !== id));
    } catch (e) {
      console.error(e);
    } finally {
      setDeleting(null);
    }
  };

  // ── submit ────────────────────────────────────────────────
  const handleSubmit = async () => {
    if (!selectedType) return;
    if (!form.name.trim()) { setError(t("consult.nameRequired")); return; }

    setLoading(true);
    setError(null);
    try {
      await consultationService.create({ type: selectedType, ...form });
      setStep("done");
      fetchConsultations();
    } catch (e: any) {
      setError(e?.response?.data?.message ?? t("consult.submitError"));
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setStep("select");
    setSelectedType(null);
    setForm({ name:"", phone:"", message:"" });
    setError(null);
  };

  // ── unread replies ────────────────────────────────────────
  const repliedCount = consultations.filter(c => c.status === "ans").length;
  const pendingCount = consultations.filter(c => c.status === "pending").length;

  // ─────────────────────────────────────────────────────────
  return (
    <section className="py-16 bg-[#EFF4FA] dark:bg-[#061327] transition-colors duration-300" id="consultation">
      <div className="container mx-auto px-4 max-w-2xl">

        {/* Section header */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 bg-[#3A77B5]/12 border border-[#3A77B5]/30 rounded-full px-4 py-1.5 text-xs text-[#184890] dark:text-[#6E9CD2] font-semibold mb-4">
            <span className="w-1.5 h-1.5 rounded-full bg-[#3A77B5] animate-pulse inline-block" />
            {t("consult.availableNow")}
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-[#0E2A56] dark:text-[#E8F0FB] mb-2">
            {t("consult.title")}
          </h2>
          <p className="text-[#5A6A85] dark:text-[#9DB6D6] text-sm leading-relaxed max-w-md mx-auto">
            {t("consult.subtitle")}
          </p>
        </div>

        {/* ── Not logged in ── */}
        {!isLoggedIn && (
          <div className="text-center er-card rounded-2xl p-8">
            <div className="text-4xl mb-4">🔒</div>
            <p className="text-[#0E2A56] dark:text-[#E8F0FB] mb-2 font-semibold">{t("consult.loginRequired")}</p>
            <p className="text-[#6B7F9E] dark:text-[#7A93B8] text-sm mb-6">{t("consult.loginHint")}</p>
            <button onClick={() => navigate("/login")}
              className="er-btn px-6 py-3 rounded-xl text-sm">
              {t("nav.login")}
            </button>
          </div>
        )}

        {/* ── Logged in ── */}
        {isLoggedIn && (
          <div className="space-y-6">

            {/* ── Step: select type ── */}
            {step === "select" && (
              <div>
                <p className="text-sm text-[#6B7F9E] dark:text-[#7A93B8] mb-4 text-center">{t("consult.chooseMethod")}</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {optionList.map(opt => (
                    <button key={opt.type} onClick={() => { setSelectedType(opt.type); setStep("form"); }}
                      className="group p-5 rounded-2xl er-card
                        hover:border-[#3A77B5]/50 hover:bg-[#3A77B5]/8
                        transition-all duration-200 text-start hover:-translate-y-1 active:scale-95">
                      <div className="text-3xl mb-3 transition-transform duration-200 group-hover:scale-110">
                        {opt.icon}
                      </div>
                      <h3 className="text-[#0E2A56] dark:text-[#E8F0FB] font-bold text-sm mb-1">{opt.title}</h3>
                      <p className="text-[#5A6A85] dark:text-[#9DB6D6] text-xs leading-relaxed">{opt.desc}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* ── Step: form ── */}
            {step === "form" && selectedType && (
              <div className="er-card rounded-2xl p-5 sm:p-6">
                {/* Header */}
                <div className="flex items-center justify-between mb-5">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#3A77B5]/15 border border-[#3A77B5]/30 flex items-center justify-center text-xl">
                      {options[selectedType].icon}
                    </div>
                    <div>
                      <h3 className="text-[#0E2A56] dark:text-[#E8F0FB] font-bold text-sm">
                        {options[selectedType].title}
                      </h3>
                      <p className="text-xs text-[#6B7F9E] dark:text-[#7A93B8]">{t("consult.formHint")}</p>
                    </div>
                  </div>
                  <button onClick={reset}
                    className="text-[#6B7F9E] dark:text-[#7A93B8] hover:text-[#0E2A56] dark:hover:text-[#E8F0FB] transition-colors text-sm">
                    ✕
                  </button>
                </div>

                <div className="space-y-3">
                  <Input name="name"    value={form.name}    onChange={e => setForm(p=>({...p,name:e.target.value}))}    placeholder={t("consult.fullName")} />
                  <Input name="phone"   value={form.phone}   onChange={e => setForm(p=>({...p,phone:e.target.value}))}   placeholder={t("consult.phoneOptional")} type="tel" />
                  <textarea name="message" value={form.message}
                    onChange={e => setForm(p=>({...p,message:e.target.value}))}
                    placeholder={t("consult.messagePlaceholder")}
                    rows={4}
                    className="er-field resize-none" />
                </div>

                {error && (
                  <p className="text-red-500 dark:text-red-400 text-xs mt-3 flex items-center gap-1.5">
                    <span>⚠️</span>{error}
                  </p>
                )}

                <div className="flex gap-3 mt-4">
                  <button onClick={reset}
                    className="px-4 py-2.5 rounded-xl border border-[#DEE9F5] dark:border-[#143C75] text-sm text-[#6B7F9E] dark:text-[#7A93B8] hover:text-[#0E2A56] dark:hover:text-[#E8F0FB] hover:border-[#3A77B5]/50 transition-all active:scale-95">
                    {t("common.back")}
                  </button>
                  <button onClick={handleSubmit} disabled={loading || !form.name.trim()}
                    className="er-btn flex-1 py-2.5 rounded-xl text-sm disabled:opacity-50 active:scale-95">
                    {loading
                      ? <><span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin"/>{t("consult.sending")}</>
                      : t("consult.send")
                    }
                  </button>
                </div>
              </div>
            )}

            {/* ── Step: done ── */}
            {step === "done" && (
              <div className="text-center er-card border-[#3A77B5]/25 rounded-2xl p-8">
                <div className="w-16 h-16 rounded-full bg-[#3A77B5]/15 border-2 border-[#3A77B5] flex items-center justify-center text-3xl mx-auto mb-4 animate-bounce">
                  ✅
                </div>
                <h3 className="text-[#0E2A56] dark:text-[#E8F0FB] font-black text-lg mb-2">{t("consult.doneTitle")}</h3>
                <p className="text-[#5A6A85] dark:text-[#9DB6D6] text-sm mb-6 leading-relaxed">
                  {t("consult.doneDesc")}<br />
                  {t("consult.doneHint")}
                </p>
                <div className="flex gap-3 justify-center">
                  <button onClick={reset}
                    className="px-5 py-2.5 rounded-xl border border-[#DEE9F5] dark:border-[#143C75] text-sm text-[#5A6A85] dark:text-[#9DB6D6] hover:text-[#0E2A56] dark:hover:text-[#E8F0FB] hover:border-[#3A77B5]/50 transition-all active:scale-95">
                    {t("consult.newConsultation")}
                  </button>
                  <button onClick={() => { setShowList(true); fetchConsultations(); }}
                    className="er-btn px-5 py-2.5 rounded-xl text-sm active:scale-95">
                    {t("consult.viewMine")}
                  </button>
                </div>
              </div>
            )}

            {/* ── My consultations button ── */}
            {step !== "done" && (
              <button onClick={() => { setShowList(true); fetchConsultations(); }}
                className="relative w-full py-3 rounded-2xl er-card text-[#0E2A56] dark:text-[#E8F0FB] font-semibold text-sm
                  hover:border-[#3A77B5]/50 transition-all active:scale-[.98] flex items-center justify-center gap-2">
                {t("consult.myPrevious")}
                {consultations.length > 0 && (
                  <span className="flex items-center gap-3 text-xs">
                    {pendingCount > 0 && (
                      <span className="bg-amber-500 text-black font-black px-2 py-0.5 rounded-full">
                        {pendingCount} {t("consult.waitingBadge")}
                      </span>
                    )}
                    {repliedCount > 0 && (
                      <span className="bg-[#3A77B5] text-white font-black px-2 py-0.5 rounded-full">
                        {repliedCount} {t("consult.replyBadge")}
                      </span>
                    )}
                  </span>
                )}
              </button>
            )}
          </div>
        )}

        {/* ── Modal: my consultations ── */}
        {showList && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
            onClick={() => setShowList(false)}>
            <div className="w-full max-w-lg er-card rounded-3xl shadow-2xl overflow-hidden"
              onClick={e => e.stopPropagation()}>

              {/* Modal header */}
              <div className="flex items-center justify-between px-5 py-4 border-b border-[#DEE9F5] dark:border-[#143C75]">
                <div>
                  <h3 className="text-[#0E2A56] dark:text-[#E8F0FB] font-black text-base">{t("consult.myConsultations")}</h3>
                  <p className="text-xs text-[#6B7F9E] dark:text-[#7A93B8] mt-0.5">{t("consult.count", { count: consultations.length })}</p>
                </div>
                <button onClick={() => setShowList(false)}
                  className="w-8 h-8 rounded-xl bg-[#F2F7FC] dark:bg-[#0F2E5C] border border-[#DEE9F5] dark:border-[#143C75] flex items-center justify-center text-[#6B7F9E] dark:text-[#7A93B8] hover:text-[#0E2A56] dark:hover:text-[#E8F0FB] transition-colors text-sm">
                  ✕
                </button>
              </div>

              {/* Modal body */}
              <div className="p-4 max-h-[65vh] overflow-y-auto space-y-3">
                {loadingList ? (
                  Array(2).fill(0).map((_,i) => (
                    <div key={i} className="h-16 rounded-2xl bg-[#E6EDF7] dark:bg-[#13305A] animate-pulse" />
                  ))
                ) : consultations.length === 0 ? (
                  <div className="text-center py-12">
                    <div className="text-4xl mb-3">📭</div>
                    <p className="text-[#5A6A85] dark:text-[#9DB6D6] text-sm">{t("consult.empty")}</p>
                  </div>
                ) : (
                  consultations.map(c => (
                    <div key={c.id} style={{ opacity: deleting === c.id ? 0.4 : 1 }} className="transition-opacity">
                      <ConsultCard c={c} onDelete={handleDelete} />
                    </div>
                  ))
                )}
              </div>

              {/* Modal footer */}
              <div className="px-4 py-3 border-t border-[#DEE9F5] dark:border-[#143C75]">
                <button onClick={() => setShowList(false)}
                  className="er-btn w-full py-2.5 rounded-xl text-sm active:scale-95">
                  {t("consult.close")}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
