import { useEffect, useState } from "react";
import { api, errorText } from "./api";
import { I } from "./ui";

/**
 * «أكّد حجزك» — the in-app version of the link in the confirmation email.
 * A signed-in owner (or the browser that made the booking) is already proof enough,
 * so the button confirms directly and the email stays the copy that carries the details.
 */
export function ConfirmBookingNotice({ base, gt, expires, onDone }: {
  base: string; gt?: string | null; expires?: string | null; onDone?: () => void;
}) {
  const hdr = gt ? { headers: { "X-Guest-Token": gt } } : undefined;
  const [busy, setBusy] = useState<"" | "c" | "r">("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [exp, setExp] = useState<string | null>(expires || null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 20000); return () => clearInterval(t); }, []);
  const left = exp ? Math.max(0, Math.round((new Date(exp).getTime() - now) / 60000)) : null;

  const confirm = async () => {
    setBusy("c"); setErr(""); setMsg("");
    try {
      const r = await api.post(`${base}/confirm`, {}, hdr);
      setMsg(r.data?.needs_payment ? "تم تأكيد حجزك. باقي إتمام الدفع." : "تم تأكيد حجزك.");
      onDone?.();
    } catch (e) { setErr(errorText(e)); }
    setBusy("");
  };
  const resend = async () => {
    setBusy("r"); setErr(""); setMsg("");
    try {
      const r = await api.post(`${base}/resend-confirmation`, {}, hdr);
      setExp(r.data?.expires_at || null);
      setMsg(`بعتنالك إيميل تاني على ${r.data?.sent_to || "بريدك"}.`);
    } catch (e) { setErr(errorText(e)); }
    setBusy("");
  };

  if (msg && !err && busy === "") {
    // After a successful confirm or resend the notice turns into a plain confirmation line.
    return <div className="notice ok" role="status"><I n="circle-check" /><span>{msg}</span></div>;
  }
  return (
    <div className="notice warn cnf" role="status">
      <I n="envelope-circle-check" />
      <div className="cnf-in">
        <b>باقي خطوة: أكّد حجزك</b>
        <span>
          بعتنالك إيميل فيه بيانات الحجز. اضغط «أكّد حجزك» هنا أو من الإيميل.
          {left !== null ? <> باقي <b>{left}</b> دقيقة، وبعدها الحجز بيتلغي والموعد بيتفتح لغيرك.</> : null}
        </span>
        {err ? <span className="cnf-err">{err}</span> : null}
        {msg ? <span className="cnf-ok">{msg}</span> : null}
        <div className="cnf-act">
          <button type="button" className="btn sm" disabled={busy !== ""} onClick={confirm}>
            {busy === "c" ? <span className="spin" /> : <I n="check" />}أكّد حجزك
          </button>
          <button type="button" className="btn sm sec" disabled={busy !== ""} onClick={resend}>
            {busy === "r" ? <span className="spin" /> : <I n="paper-plane" />}إعادة إرسال الإيميل
          </button>
        </div>
      </div>
    </div>
  );
}
