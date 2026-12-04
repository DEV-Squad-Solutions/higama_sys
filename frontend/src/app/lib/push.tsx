import { useEffect, useState } from "react";
import { api } from "./api";
import { I } from "./ui";
import { useAuth } from "./auth";

const toKey = (b64: string) => { const p = "=".repeat((4 - (b64.length % 4)) % 4); const raw = atob((b64 + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(raw, (c) => c.charCodeAt(0)); };
type St = "loading" | "unsupported" | "denied" | "off" | "on";

/** Admin switch: get a push notification on this phone for every new booking. */
export function PushToggle({ banner = false }: { banner?: boolean } = {}) {
  const { user } = useAuth();
  const [st, setSt] = useState<St>("loading"); const [msg, setMsg] = useState("");
  const ok = typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  useEffect(() => {
    if (!ok) { setSt("unsupported"); return; }
    if (Notification.permission === "denied") { setSt("denied"); return; }
    navigator.serviceWorker.getRegistration("/sw.js").then((r) => r?.pushManager.getSubscription()).then((s) => setSt(s ? "on" : "off")).catch(() => setSt("off"));
  }, [ok]);
  const on = async () => {
    setMsg("");
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") { setSt(perm === "denied" ? "denied" : "off"); return; }
      const reg = await navigator.serviceWorker.register("/sw.js"); await navigator.serviceWorker.ready;
      const { data } = await api.get<{ key: string }>("/push/key");
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(data.key) });
      await api.post("/push/subscribe", sub.toJSON());
      setSt("on"); setMsg("الإشعارات اتفعلت على الموبايل ده.");
    } catch { setMsg("معرفناش نفعّل الإشعارات. جرّب تاني."); }
  };
  const off = async () => {
    try {
      const reg = await navigator.serviceWorker.getRegistration("/sw.js"); const sub = await reg?.pushManager.getSubscription();
      if (sub) { await api.post("/push/unsubscribe", { endpoint: sub.endpoint }); await sub.unsubscribe(); }
      setSt("off"); setMsg("");
    } catch { setMsg("حصلت مشكلة. جرّب تاني."); }
  };
  const test = async () => { try { const { data } = await api.post<{ sent: number }>("/push/test"); setMsg(data.sent ? "بعتنا إشعار تجربة." : "مفيش جهاز متسجل."); } catch { setMsg("فشلت التجربة."); } };
  const doc = user?.role === "specialist";
  if (st === "loading" || !(user?.role === "admin" || doc)) return null;
  if (banner) {
    if (st === "on") return null;
    return (
      <div className="notice" role="region" aria-label="تفعيل إشعارات الموبايل" style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", margin: "0 0 16px" }}>
        <I n="bell" />
        <span style={{ flex: 1, minWidth: 180 }}>{st === "unsupported" ? "الإشعارات مش مدعومة في المتصفح ده. على الآيفون: افتح الموقع من Safari ثم \"إضافة إلى الشاشة الرئيسية\" وافتحه منها."
          : st === "denied" ? "الإشعارات محظورة للموقع ده. فعّلها من إعدادات المتصفح ثم ارجع هنا."
          : doc ? "فعّل الإشعارات عشان يوصلك تنبيه على موبايلك مع كل حجز جديد ليك." : "فعّل الإشعارات عشان يوصلك تنبيه على موبايلك مع كل حجز جديد وكل إثبات تحويل واستشارة."}</span>
        {st === "off" ? <button className="btn" onClick={on}><I n="bell" /> فعّل الإشعارات على الموبايل ده</button> : null}
        {msg ? <small className="muted" style={{ width: "100%" }}>{msg}</small> : null}
      </div>
    );
  }
  if (st === "unsupported") return <p className="muted" style={{ fontSize: 12, padding: "0 12px" }}>الإشعارات مش مدعومة في المتصفح ده. على الآيفون: افتح الموقع من Safari ثم "إضافة إلى الشاشة الرئيسية" وافتحه منها.</p>;
  if (st === "denied") return <p className="muted" style={{ fontSize: 12, padding: "0 12px" }}>الإشعارات محظورة للموقع ده. فعّلها من إعدادات المتصفح.</p>;
  return (
    <div style={{ display: "grid", gap: 4 }}>
      {st === "on"
        ? <><button className="adx-link" onClick={off}><I n="bell-slash" /><span>إيقاف {doc ? "إشعارات حجوزاتي" : "إشعارات الحجز"}</span></button><button className="adx-link" onClick={test}><I n="paper-plane" /><span>إشعار تجربة</span></button></>
        : <button className="adx-link" onClick={on}><I n="bell" /><span>{doc ? "إشعارات حجوزاتي على الموبايل" : "إشعارات الحجز على الموبايل"}</span></button>}
      {msg ? <small className="muted" style={{ padding: "0 12px" }}>{msg}</small> : null}
    </div>
  );
}
