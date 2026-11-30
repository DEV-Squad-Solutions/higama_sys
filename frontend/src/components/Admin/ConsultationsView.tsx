import Icon from "../ui/Icon";
import { useState } from "react";
import type { Consultation, ConsultationStatus } from "./adminTypes";
import { ConfirmDialog } from "./ui";

// ─────────────────────────────────────────────────────────────
// 5. CONSULTATIONS
// ─────────────────────────────────────────────────────────────
const CONSULT_TYPE_LABEL: Record<string, string> = {
  voice: "مكالمة صوتية",
  chat: "محادثة نصية",
  video: "مكالمة مرئية",
};

const CONSULT_STATUS_CFG: Record<string, { label: string; tw: string }> = {
  pending: {
    label: "قيد الانتظار",
    tw: "text-amber-400  bg-amber-500/15  border-amber-500/30",
  },
  ans: {
    label: "تم الرد",
    tw: "text-emerald-400 bg-emerald-500/15 border-emerald-500/30",
  },
};

export default function ConsultationsView({
  consultations = [],
  loading,
  onReply,
  onDelete,
}: {
  consultations?: Consultation[];
  loading: boolean;
  onReply: (id: number, reply: string) => void;
  onDelete: (id: number) => void;
}) {
  const [filter, setFilter] = useState<ConsultationStatus | "all">("all");
  const [replies, setReplies] = useState<Record<number, string>>({});
  const [sending, setSending] = useState<number | null>(null);
  const [confirm, setConfirm] = useState<number | null>(null);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());

  const safe = Array.isArray(consultations) ? consultations : [];
  const filtered = safe.filter((c) => filter === "all" || c.status === filter);
  const pending = safe.filter((c) => c.status === "pending").length;

  const toggleExpand = (id: number) =>
    setExpanded((p) => {
      const n = new Set(p);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

  const handleSend = async (id: number) => {
    const text = replies[id]?.trim();
    if (!text) return;
    setSending(id);
    await onReply(id, text);
    setReplies((p) => ({ ...p, [id]: "" }));
    setSending(null);
  };

  return (
    <div className="space-y-5">
      {confirm !== null && (
        <ConfirmDialog
          title="حذف الاستشارة؟"
          body="سيتم حذف هذه الاستشارة نهائياً."
          onConfirm={() => {
            onDelete(confirm);
            setConfirm(null);
          }}
          onCancel={() => setConfirm(null)}
        />
      )}

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-black text-ink">
            الاستشارات
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">{safe.length} إجمالي</p>
        </div>
        {pending > 0 && (
          <span className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 text-xs font-bold animate-pulse">
            <Icon name="bell" /> {pending} بانتظار الرد
          </span>
        )}
      </div>

      <div className="flex gap-2 flex-wrap">
        {(
          [
            { val: "all", label: "الكل", count: safe.length },
            { val: "pending", label: "قيد الانتظار", count: pending },
            {
              val: "ans",
              label: "تم الرد",
              count: safe.filter((c) => c.status === "ans").length,
            },
          ] as const
        ).map((f) => (
          <button
            key={f.val}
            onClick={() => setFilter(f.val)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border transition-all active:scale-95
              ${
                filter === f.val
                  ? "bg-emerald-500/15 border-emerald-500/50 text-emerald-400"
                  : "bg-page border-linestrong text-gray-400 hover:border-brand-200"
              }`}
          >
            {f.label}
            <span
              className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black
              ${filter === f.val ? "bg-emerald-500 text-white" : "bg-soft text-gray-400"}`}
            >
              {f.count}
            </span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array(3)
            .fill(0)
            .map((_, i) => (
              <div
                key={i}
                className="h-32 rounded-2xl bg-page animate-pulse"
                style={{ animationDelay: `${i * 80}ms` }}
              />
            ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-14 bg-soft border border-line rounded-2xl">
          <div className="text-4xl mb-3"><Icon name="empty" /></div>
          <p className="text-gray-400 text-sm font-semibold">
            لا توجد استشارات
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((c, i) => {
            const isOpen = expanded.has(c.id);
            const statusCfg =
              CONSULT_STATUS_CFG[c.status] ?? CONSULT_STATUS_CFG["pending"];
            return (
              <div
                key={c.id}
                style={{ animationDelay: `${i * 40}ms` }}
                className={`bg-white border rounded-2xl overflow-hidden transition-all duration-300 animate-[fadeIn_.35s_ease_both]
                  ${
                    c.status === "pending"
                      ? "border-amber-500/20 hover:border-amber-500/35"
                      : "border-line hover:border-linestrong"
                  }`}
              >
                <div className="flex items-start gap-4 p-4">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-base font-black text-white flex-shrink-0">
                    {c.name?.[0] ?? "؟"}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <div>
                        <p className="text-ink font-bold text-sm">{c.name}</p>
                        {c.phone && (
                          <p className="text-xs text-gray-500">{c.phone}</p>
                        )}
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2.5 py-1 rounded-full border flex-shrink-0 ${statusCfg.tw}`}
                      >
                        {statusCfg.label}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-3 text-[11px] text-gray-500">
                      <span>{CONSULT_TYPE_LABEL[c.type] ?? c.type}</span>
                      <span><Icon name="schedule" /> {c.created_at?.slice(0, 10)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      onClick={() => toggleExpand(c.id)}
                      className="w-8 h-8 rounded-xl bg-page border border-linestrong flex items-center justify-center text-gray-400 hover:text-ink hover:border-brand-200 transition-all text-xs"
                    >
                      {isOpen ? "▲" : "▼"}
                    </button>
                    <button
                      onClick={() => setConfirm(c.id)}
                      className="w-8 h-8 rounded-xl bg-page border border-linestrong flex items-center justify-center text-gray-600 hover:text-red-400 hover:border-red-500/30 transition-all text-sm"
                    >
                      <Icon name="trash" />
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="px-4 pb-4 space-y-3 border-t border-line pt-3 animate-[fadeIn_.2s_ease]">
                    {c.message && (
                      <div>
                        <p className="text-[10px] text-gray-600 mb-1.5 font-semibold uppercase tracking-wide">
                          رسالة العميل
                        </p>
                        <div className="bg-page border border-line rounded-xl px-3 py-2.5 text-sm text-gray-300 leading-relaxed">
                          {c.message}
                        </div>
                      </div>
                    )}
                    {c.doctor_reply && (
                      <div>
                        <p className="text-[10px] text-emerald-500/70 mb-1.5 font-semibold uppercase tracking-wide">
                          رد الطبيب
                        </p>
                        <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-3 py-2.5 text-sm text-emerald-300 leading-relaxed">
                          <Icon name="chat" /> {c.doctor_reply}
                        </div>
                      </div>
                    )}
                    {c.status === "pending" && (
                      <div>
                        <p className="text-[10px] text-gray-600 mb-1.5 font-semibold uppercase tracking-wide">
                          الرد
                        </p>
                        <div className="flex gap-2">
                          <textarea
                            value={replies[c.id] ?? ""}
                            onChange={(e) =>
                              setReplies((p) => ({
                                ...p,
                                [c.id]: e.target.value,
                              }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === "Enter" && e.ctrlKey)
                                handleSend(c.id);
                            }}
                            placeholder="اكتب ردك هنا... (Ctrl+Enter للإرسال)"
                            rows={3}
                            className="flex-1 bg-page border border-linestrong rounded-xl px-3 py-2.5 text-sm text-ink placeholder-gray-600 focus:outline-none focus:border-emerald-500/60 resize-none transition-colors"
                          />
                          <button
                            onClick={() => handleSend(c.id)}
                            disabled={
                              sending === c.id || !replies[c.id]?.trim()
                            }
                            className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 text-white font-bold text-xs disabled:opacity-50 hover:-translate-y-0.5 transition-all active:scale-95 self-end flex items-center gap-1.5 shadow-lg shadow-emerald-500/20"
                          >
                            {sending === c.id ? (
                              <span className="w-3.5 h-3.5 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                            ) : (
                              <>إرسال <Icon name="send" /></>
                            )}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

