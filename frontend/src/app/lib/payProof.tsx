import { useState } from "react";
import { errorText, guestToken } from "./api";
import { postImage } from "./upload";
import { useAuth } from "./auth";
import { useCenter } from "./center";
import { I, money } from "./ui";
import { fmtDate } from "../pages/Booking";

export const DEFAULT_PAY_TEXT = "ادفع {amount} فودافون كاش على الرقم {number} عشان نأكد حجزك، وارفع صورة التحويل هنا.";

/** The one place that turns the centre's settings into the sentence the customer reads. */
export function payText(note: string | null | undefined, number: string, amount: number): string {
  return (note?.trim() || DEFAULT_PAY_TEXT).split("{number}").join(number).split("{amount}").join(money(amount));
}

export function amountDue(c: { pay_mode?: string; pay_deposit?: number | string | null } | null | undefined, price: number): number {
  const dep = Number(c?.pay_deposit || 0);
  return c?.pay_mode === "fixed" && dep > 0 ? Math.min(dep, price) : price;
}

/** Vodafone Cash block shown after booking: the number, the amount, and the screenshot upload with its state. */
export function PayProof({ bookingId, price, amount: given, uploadedAt, status, onUploaded }: { bookingId: number; price: number; amount?: number; uploadedAt?: string | null; status: string; onUploaded?: (at: string) => void }) {
  const { center } = useCenter();
  const { user } = useAuth();
  const [at, setAt] = useState<string | null>(uploadedAt || null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const number = (center?.vodafone_number || "").trim();
  const amount = given && given > 0 ? given : amountDue(center, price);
  if (status === "cancelled" || status === "completed") return null;
  const send = async (file?: File) => {
    if (!file) return;
    setErr(""); setBusy(true);
    try {
      const r = await postImage<{ proof_uploaded_at?: string }>(user ? `/my-bookings/${bookingId}/proof` : `/guest/bookings/${bookingId}/proof`, "proof", file, user ? {} : { headers: { "X-Guest-Token": guestToken() || "" } });
      setAt(r.data.proof_uploaded_at || new Date().toISOString()); onUploaded?.(r.data.proof_uploaded_at || "");
    } catch (x) { setErr(errorText(x)); } finally { setBusy(false); }
  };
  return (
    <section className="card payproof" data-testid="pay-proof" style={{ textAlign: "start", margin: "14px 0" }}>
      <h3 style={{ margin: "0 0 8px" }}><I n="wallet" /> الدفع بفودافون كاش</h3>
      {number ? <>
        <p style={{ margin: "0 0 8px" }}>{payText(center?.payment_note, number, amount)}</p>
        <div className="sumline"><span>رقم فودافون كاش</span><b dir="ltr" data-testid="vc-number">{number}</b></div>
        <div className="sumline"><span>المبلغ</span><b>{money(amount)}</b></div>
      </> : <p className="notice err" role="note" data-testid="vc-missing">رقم فودافون كاش لسه ما اتحددش من المركز. كلّم المركز عشان يبعتلك الرقم، وبعدها ارفع صورة التحويل هنا.</p>}
      {at ? <p className="notice ok" role="status" data-testid="proof-received" style={{ marginTop: 10 }}><I n="circle-check" /> صورة التحويل وصلت ({fmtDate(at.slice(0, 10))}). المركز هيراجعها ويأكد حجزك. حالة الحجز: {status === "confirmed" ? "مؤكد" : "قيد المراجعة"}.</p> : null}
      {err ? <p className="notice err" role="alert" style={{ marginTop: 10 }}>{err}</p> : null}
      {status === "confirmed" ? null : <label className="btn block" style={{ cursor: "pointer", marginTop: 10 }}><I n="camera" />{busy ? "جارٍ الرفع..." : at ? "غيّر صورة التحويل" : "ارفع صورة التحويل"}<input type="file" accept="image/png,image/jpeg,image/webp" hidden disabled={busy} onChange={(e) => { send(e.target.files?.[0]); e.target.value = ""; }} /></label>}
    </section>
  );
}
