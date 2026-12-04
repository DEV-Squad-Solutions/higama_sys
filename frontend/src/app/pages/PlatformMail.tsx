import { useCallback, useEffect, useState } from "react";
import { api, errorText } from "../lib/api";
import { BottomSheet, I } from "../lib/ui";
import { Fld, Msg } from "./Admin";
import { useConfirm, useConfirmSave } from "../lib/confirm";

interface Tpl { label: string; subject: string | null; intro: string | null; default_subject: string; default_intro: string }
interface Mail { configured: boolean; source?: "settings" | "env" | "none"; host: string; port: number; encryption: "tls" | "ssl"; username: string; has_password: boolean; from_address: string; from_name: string; templates: Record<string, Tpl> }

/** Platform-wide email (SMTP) settings: one sender for every center's confirmation emails. Super admin only. */
export default function PlatformMail() {
  const confirmSave = useConfirmSave();
  const ask = useConfirm();
  const [d, setD] = useState<Mail | null>(null);
  const [open, setOpen] = useState(false); const [e, setE] = useState(""); const [m, setM] = useState(""); const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ host: "", port: "587", encryption: "tls", username: "", password: "", from_address: "", from_name: "" });
  const [tpl, setTpl] = useState<Record<string, { subject: string; intro: string }>>({});
  const [to, setTo] = useState("");
  const load = useCallback(() => { api.get<Mail>("/platform/mail").then((r) => setD(r.data)).catch((x) => setE(errorText(x))); }, []);
  useEffect(load, [load]);
  if (!d) return <div className="card sk" style={{ height: 120 }} />;
  const edit = () => {
    setE(""); setM(""); setF({ host: d.host || (d.configured ? "" : "smtp.gmail.com"), port: String(d.port || 587), encryption: d.encryption || "tls", username: d.username, password: "", from_address: d.from_address, from_name: d.from_name });
    setTpl(Object.fromEntries(Object.entries(d.templates).map(([k, t]) => [k, { subject: t.subject || "", intro: t.intro || "" }]))); setOpen(true);
  };
  const save = async () => {
    if (!(await confirmSave())) return;
    setE(""); setBusy(true);
    try {
      const r = await api.put<Mail>("/platform/mail", { host: f.host.trim(), port: Number(f.port), encryption: f.encryption, username: f.username.trim() || null, ...(f.password ? { password: f.password } : {}), from_address: f.from_address.trim(), from_name: f.from_name.trim() || null, templates: tpl });
      setD(r.data); setOpen(false); setM("اتحفظت إعدادات الإيميل. جرّب إرسال رسالة تجريبية.");
    } catch (x) { setE(errorText(x)); }
    setBusy(false);
  };
  const remove = async () => {
    if (!(await ask({ title: "إزالة إعدادات الإيميل؟", body: "الرسائل مش هتتبعت لحد ما تضيف إعدادات جديدة. نصوص الرسائل هتفضل محفوظة.", confirmText: "إزالة الإعدادات", danger: true }))) return;
    setE(""); setM(""); setBusy(true);
    try { const r = await api.delete<Mail>("/platform/mail"); setD(r.data); setM("اتشالت إعدادات الإيميل."); } catch (x) { setE(errorText(x)); }
    setBusy(false);
  };
  const test = async () => { setE(""); setM(""); setBusy(true); try { await api.post("/platform/mail/test", { to: to.trim() }); setM("اتبعتت رسالة تجريبية. راجع الإيميل (والـ Spam)."); } catch (x) { setE(errorText(x)); } setBusy(false); };
  return (<section className="card" style={{ marginBottom: 16 }}>
    <h2 className="pl-h" style={{ marginTop: 0 }}>إعدادات الإيميل (لكل المنصة)</h2>
    <p className="muted" style={{ fontSize: 14 }}>إيميل واحد بيبعت منه رسائل التأكيد وكود التفعيل واستعادة كلمة المرور لكل المراكز.</p>
    <Msg ok={m} err={open ? "" : e} />
    <p><span className={`tag ${d.configured ? "ok" : "danger"}`}>{d.configured ? (d.source === "env" ? "مفعّل من إعدادات السيرفر (.env)" : "مفعّل") : "غير مضبوط: الرسائل مش بتتبعت"}</span></p>
    {d.configured ? <ul className="sec-prev"><li><b>السيرفر</b><span dir="ltr">{d.host}:{d.port} ({d.encryption.toUpperCase()})</span></li><li><b>اسم المستخدم</b><span dir="ltr">{d.username || "—"}</span></li><li><b>كلمة السر</b><span>{d.has_password ? "محفوظة (مش بتظهر)" : "غير محفوظة"}</span></li><li><b>المرسل</b><span dir="ltr">{d.from_name ? `${d.from_name} <${d.from_address}>` : d.from_address}</span></li></ul> : null}
    <button className="btn sm sec" onClick={edit}><I n="pen" />{d.configured ? "تعديل" : "إضافة الإعدادات"}</button>
    {d.configured ? <button className="btn sm sec" style={{ marginInlineStart: 8 }} disabled={busy} onClick={remove}><I n="trash" />إزالة</button> : null}
    {d.configured ? <div className="fld" style={{ marginTop: 12 }}><label htmlFor="pm-to">إرسال رسالة تجريبية إلى</label><input id="pm-to" className="inp" dir="ltr" type="email" value={to} onChange={(x) => setTo(x.target.value)} /><button className="btn sm" style={{ marginTop: 8 }} disabled={busy || !to.includes("@")} onClick={test}><I n="paper-plane" />إرسال تجربة</button></div> : null}
    {open ? <BottomSheet label="إعدادات الإيميل" onClose={() => setOpen(false)}><div className="bk"><Msg err={e} />
      <p className="muted" style={{ fontSize: 14 }}>جيميل: لازم باسورد تطبيق (App password) مش باسورد الحساب. السيرفر smtp.gmail.com والمنفذ 587 (TLS).</p>
      <Fld id="pm-h" label="سيرفر SMTP" v={f.host} set={(v) => setF({ ...f, host: v })} dir="ltr" maxLength={190} />
      <Fld id="pm-p" label="المنفذ (Port)" v={f.port} set={(v) => setF({ ...f, port: v.replace(/\D/g, "") })} dir="ltr" inputMode="numeric" maxLength={5} />
      <div className="fld"><label htmlFor="pm-e">التشفير</label><select id="pm-e" className="inp" value={f.encryption} onChange={(x) => setF({ ...f, encryption: x.target.value })}><option value="tls">TLS / STARTTLS (منفذ 587)</option><option value="ssl">SSL (منفذ 465)</option></select></div>
      <Fld id="pm-u" label="اسم المستخدم" v={f.username} set={(v) => setF({ ...f, username: v })} dir="ltr" maxLength={190} autoComplete="off" />
      <div className="fld"><label htmlFor="pm-w">كلمة السر {d.has_password ? "(سيبها فاضية لو مش عايز تغيّرها)" : ""}</label><input id="pm-w" className="inp" type="password" dir="ltr" autoComplete="new-password" maxLength={300} value={f.password} onChange={(x) => setF({ ...f, password: x.target.value })} /></div>
      <Fld id="pm-a" label="إيميل المرسل (From)" v={f.from_address} set={(v) => setF({ ...f, from_address: v })} dir="ltr" maxLength={190} />
      <Fld id="pm-n" label="اسم المرسل" v={f.from_name} set={(v) => setF({ ...f, from_name: v })} maxLength={80} />
      <details className="card" style={{ padding: 0 }}><summary style={{ cursor: "pointer", fontWeight: 800, padding: "12px 14px" }}>نصوص الرسائل (اختياري)</summary><div style={{ padding: "0 14px 14px", display: "grid", gap: 10 }}>
      <p className="muted" style={{ fontSize: 14 }}>جاهزة بالعربي. سيب الخانة فاضية لاستخدام النص الأصلي. تقدر تكتب {"{code}"} للكود و{"{name}"} للاسم.</p>
      {Object.entries(d.templates).map(([k, t]) => <div className="card" key={k}><b>{t.label}</b>
        <Fld id={`pm-s-${k}`} label="عنوان الرسالة" v={tpl[k]?.subject || ""} set={(v) => setTpl({ ...tpl, [k]: { ...tpl[k], subject: v } })} placeholder={t.default_subject} maxLength={160} />
        <div className="fld"><label htmlFor={`pm-i-${k}`}>الجملة الأولى</label><textarea id={`pm-i-${k}`} className="inp" maxLength={500} placeholder={t.default_intro} value={tpl[k]?.intro || ""} onChange={(x) => setTpl({ ...tpl, [k]: { ...tpl[k], intro: x.target.value } })} /></div></div>)}
      </div></details>
      <button className="btn" disabled={busy || !f.host.trim() || !f.port || !f.from_address.includes("@")} onClick={save}><I n="check" />حفظ</button></div></BottomSheet> : null}
  </section>);
}
