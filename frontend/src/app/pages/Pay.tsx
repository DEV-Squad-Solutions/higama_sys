import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api, errorText } from "../lib/api";
import { useCenter } from "../lib/center";
import { I, money } from "../lib/ui";

/** Local test checkout. Only works when the server runs in test-stub mode. No real money moves here. */
export function PayStub() {
  const [q] = useSearchParams(); const nav = useNavigate(); const { link } = useCenter();
  const b = q.get("b"), sess = q.get("s");
  const [info, setInfo] = useState<{ amount: string; channel: string } | null>(null); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  useEffect(() => { api.get(`/payments/stub/${b}`, { params: { s: sess } }).then((r) => setInfo(r.data)).catch((e) => setErr(errorText(e))); }, [b, sess]);
  const go = async (res: "pay" | "fail") => {
    setBusy(true);
    try { await api.post(`/payments/stub/${b}/${res}`, { s: sess }); nav(link("/bookings"), { replace: true }); } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  };
  return (
    <div className="auth-page"><div className="auth-wrap"><div className="card auth-card">
      <div className="auth-head"><span className="auth-ic"><I n="credit-card" /></span><h1>صفحة دفع تجريبية</h1><p className="muted">اختبار فقط. مفيش فلوس بتتسحب.</p></div>
      {err ? <div className="auth-err" role="alert"><I n="circle-exclamation" />{err}</div> : null}
      {info ? <><div className="sumline"><span>المبلغ</span><b>{money(Number(info.amount))}</b></div><div className="sumline"><span>الطريقة</span><b>{info.channel}</b></div>
        <button className="btn auth-btn" disabled={busy} onClick={() => go("pay")}><I n="check" /> تم الدفع (تجربة)</button>
        <button className="btn auth-btn sec" disabled={busy} onClick={() => go("fail")} style={{ marginTop: 8 }}>فشل الدفع (تجربة)</button></> : null}
    </div></div></div>
  );
}
