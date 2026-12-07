import { waLink } from "../lib/wa";
import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api, errorText } from "../lib/api";
import { postImage } from "../lib/upload";
import { useAuth } from "../lib/auth";
import { useCenter } from "../lib/center";
import { BottomSheet, I } from "../lib/ui";
import { own } from "./Public";
import { siteTextOverride } from "../lib/texts";

const Empty = ({ icon, t, p, onRetry }: { icon: string; t: string; p: string; onRetry?: () => void }) => <div className="state"><span className="ic"><I n={icon} /></span><h3>{t}</h3><p className="muted">{p}</p>{onRetry ? <button className="btn sec" type="button" onClick={onRetry}><I n="rotate-right" />جرّب تاني</button> : null}</div>;
const useList = <T,>(path: string) => {
  const { slug } = useCenter();
  const [d, setD] = useState<T[] | null>(null); const [err, setErr] = useState(false);
  const [tick, setTick] = useState(0);
  const reload = () => setTick((t) => t + 1);
  useEffect(() => {
    setD(null); setErr(false);
    // /works comes back as a paginator ({data: [...]}); the rest are plain arrays
    api.get<T[] | { data: T[] }>(path).then((r) => setD(Array.isArray(r.data) ? r.data : r.data.data || [])).catch(() => setErr(true));
  }, [path, slug, tick]);
  return { d, err, reload };
};

export function About() {
  const { center, link } = useCenter();
  const { d: branches } = useList<{ id: number; name: string; address: string | null; maps_url: string | null; is_primary: boolean }>("/branches");
  if (!center) return null;
  return (
    <div className="narrow"><div className="page-h"><h1>من نحن</h1>{center.tagline ? <p className="muted">{center.tagline}</p> : null}</div>
      <div className="card" style={{ marginBottom: 14 }}><h3>من نحن</h3><p style={{ whiteSpace: "pre-line" }}>{center.description || "مركز متخصص في الحجامة العلاجية، المساج العلاجي والاسترخائي، الريكافري الرياضي، والتأهيل الحركي."}</p></div>
      <div className="card" style={{ marginBottom: 14 }}><h3>رسالتنا</h3><p>تقديم خدمات علاجية احترافية تساعد على تحسين الصحة، تخفيف الألم، واستعادة النشاط والحيوية من خلال تقييم دقيق وخطة علاجية مخصصة لكل حالة، بدون مبالغة أو وعود غير واقعية.</p></div>
      <div className="card" style={{ marginBottom: 14 }}><h3>هدفنا</h3><p>توفير تجربة علاجية متكاملة تعتمد على المتابعة المستمرة والاهتمام بالتفاصيل، لتحقيق أفضل نتيجة ممكنة لكل عميل وفق احتياجاته الفردية.</p></div>
      <div className="card" style={{ marginBottom: 14 }}><h3>قيمنا</h3><ul className="guide-list"><li>الشفافية والوضوح بدون تجميل</li><li>النظافة والمعايير المهنية العالية</li><li>احترام احتياجات كل عميل</li><li>الدمج بين التراث والعلم الحديث</li></ul></div>
      <div className="card" style={{ marginTop: 12, display: "grid", gap: 10 }}><h3>تواصل معنا</h3>
        {center.phone ? <a className="sumline" href={`tel:${center.phone}`}><span><I n="phone" /> تليفون</span><b dir="ltr">{center.phone}</b></a> : null}
        {center.whatsapp ? <a className="sumline" href={waLink(center.whatsapp) || undefined}><span><I n="whatsapp" brand /> واتساب</span><b dir="ltr">{center.whatsapp}</b></a> : null}
        {center.address ? <div className="sumline"><span><I n="location-dot" /> العنوان</span><b>{center.address}</b></div> : null}
        {center.map_url ? <a className="btn sec" href={center.map_url} target="_blank" rel="noopener"><I n="map-location-dot" />افتح الخريطة</a> : null}
        {(branches || []).length > 1 ? branches!.map((b) => <div key={b.id} className="sumline"><span>{b.name}</span><b>{b.address}</b></div>) : null}</div>
      <div className="row" style={{ justifyContent: "center", marginTop: 16 }}><Link className="btn" to={link("/book")}><I n="calendar-check" />احجز جلستك</Link></div></div>
  );
}

interface Work { id: number; title: string; client: string | null; work_date: string | null; description: string | null; result: string | null; image_url: string | null; video_url?: string | null }
export function Works() {
  const { d, err, reload } = useList<Work>("/works");
  return (
    <div className="wrap"><div className="page-h"><h1>سابقة الأعمال</h1><p className="muted">شغل حقيقي مع عملاء حقيقيين.</p></div>
      {err ? <Empty icon="wifi" t="تعذر التحميل" p="اتأكد من الاتصال وحاول تاني." onRetry={reload} /> : !d ? <div className="card sk" style={{ height: 160 }} /> : !d.length ? <Empty icon="briefcase" t="لسه مفيش أعمال منشورة" p="هنضيف أعمالنا هنا قريب." />
        : <div className="grid c2">{d.map((w) => <article key={w.id} className="card">{w.video_url ? <video controls preload="metadata" src={own(w.video_url)!} style={{ width: "100%", borderRadius: 12, marginBottom: 10 }} /> : w.image_url ? <img src={own(w.image_url)!} alt="" style={{ width: "100%", borderRadius: 12, marginBottom: 10 }} loading="lazy" /> : null}
          <h3>{w.title}</h3><p className="muted" style={{ fontSize: 14 }}>{[w.client, w.work_date].filter(Boolean).join(" · ")}</p>{w.description ? <p>{w.description}</p> : null}{w.result ? <span className="tag ok">{w.result}</span> : null}</article>)}</div>}
    </div>
  );
}

interface G { id: number; type: "one" | "ba" | "video"; caption: string | null; image_url: string | null; before_url: string | null; after_url: string | null; video_url: string | null; poster_url: string | null }
export function Gallery() {
  const { d, err, reload } = useList<G>("/gallery");
  return (
    <div className="wrap"><div className="page-h"><h1>معرض الأعمال</h1><p className="muted">صور وفيديوهات من داخل المركز.</p></div>
      {err ? <Empty icon="wifi" t="تعذر التحميل" p="اتأكد من الاتصال وحاول تاني." onRetry={reload} /> : !d ? <div className="card sk" style={{ height: 160 }} /> : !d.length ? <Empty icon="images" t="المعرض فاضي حالياً" p="هنضيف صور وفيديوهات قريب." />
        : <div className="grid c2">{d.map((g) => <figure key={g.id} className="card" style={{ margin: 0 }}>
          {g.type === "video" && g.video_url ? <video controls preload="none" poster={own(g.poster_url) || undefined} src={own(g.video_url)!} style={{ width: "100%", borderRadius: 12 }} />
            : g.type === "ba" ? <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}><img src={own(g.before_url)!} alt="قبل" loading="lazy" style={{ width: "100%", borderRadius: 10 }} /><img src={own(g.after_url)!} alt="بعد" loading="lazy" style={{ width: "100%", borderRadius: 10 }} /></div>
            : <img src={own(g.image_url)!} alt={g.caption || ""} loading="lazy" style={{ width: "100%", borderRadius: 12 }} />}
          {g.caption ? <figcaption style={{ marginTop: 8 }}>{g.caption}</figcaption> : null}</figure>)}</div>}
    </div>
  );
}

export function Profile() {
  const { user, ready, setUser } = useAuth();
  const { link } = useCenter();
  const [f, setF] = useState({ name: "", email: "", ecur: "", phone: "", bio: "", age: "", weight: "", pw: "", pw2: "", cur: "" });
  const [msg, setMsg] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [editing, setEditing] = useState(false);
  const [pwMsg, setPwMsg] = useState(""); const [pwErr, setPwErr] = useState(""); const [pwBusy, setPwBusy] = useState(false); const [pwOpen, setPwOpen] = useState(false);
  useEffect(() => { if (user) setF({ name: user.name, email: user.email || "", ecur: "", phone: user.phone || "", bio: user.bio || "", age: user.age ? String(user.age) : "", weight: user.weight ? String(user.weight) : "", pw: "", pw2: "", cur: "" }); }, [user]);
  if (!ready) return null;
  if (!user) return <div className="narrow"><Empty icon="lock" t="سجّل دخول الأول" p="عشان تشوف بياناتك." /><div className="row" style={{ justifyContent: "center" }}><Link className="btn" to={link("/login")}>دخول</Link></div></div>;
  const ROLE = { super_admin: "سوبر أدمن", admin: "أدمن المركز", staff: "فريق العمل", specialist: "متخصص", customer: "عميل" }[user.role];
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const photo = async (file: File | undefined) => {
    if (!file) return; setErr(""); setMsg(""); setBusy(true);
    try { setUser((await postImage<{ user: Parameters<typeof setUser>[0] }>("/me/avatar", "photo", file, { maxMb: 6 })).data.user); setMsg("تم تحديث الصورة."); } catch (x) { setErr(errorText(x)); } finally { setBusy(false); }
  };
  const removePhoto = async () => { setErr(""); try { setUser((await api.delete("/me/avatar")).data.user); setMsg("تم حذف الصورة."); } catch (x) { setErr(errorText(x)); } };
  const save = async (e: FormEvent) => {
    e.preventDefault(); setMsg(""); setErr("");
    try {
      const body: Record<string, unknown> = { name: f.name, phone: f.phone || null, bio: f.bio || null };
      if (user.role === "customer") { body.age = f.age ? Number(f.age) : null; body.weight = f.weight ? Number(f.weight) : null; }
      const emailChanged = f.email.trim() !== "" && f.email.trim().toLowerCase() !== (user.email || "").toLowerCase();
      if (emailChanged) { body.email = f.email.trim(); body.current_password = f.ecur; }
      setUser((await api.put("/me", body)).data.user); setF((x) => ({ ...x, ecur: "" })); setMsg(emailChanged ? "تم الحفظ. الإيميل الجديد محتاج تأكيد." : "تم الحفظ."); setEditing(false);
    } catch (x) { setErr(errorText(x)); }
  };
  const changePw = async (e: FormEvent) => {
    e.preventDefault(); setPwMsg(""); setPwErr("");
    if (f.pw !== f.pw2) { setPwErr("التأكيد مش زي الباسورد الجديد."); return; }
    setPwBusy(true);
    try {
      await api.post("/me/password", { current_password: f.cur, password: f.pw, password_confirmation: f.pw2 });
      setF({ ...f, cur: "", pw: "", pw2: "" }); setPwOpen(false); setPwMsg("تم تغيير الباسورد. اتسجل خروجك من باقي الأجهزة.");
    } catch (x) {
      const er = (x as { response?: { data?: { errors?: Record<string, string[]> } } })?.response?.data?.errors ?? {};
      setPwErr(er.current_password ? "الباسورد الحالي غلط." : er.password ? "الباسورد الجديد ضعيف: 8 حروف على الأقل فيها حروف وأرقام ومختلف عن الحالي." : errorText(x));
    } finally { setPwBusy(false); }
  };
  const src = user.avatar_url ? new URL(user.avatar_url, location.origin).pathname : null;
  return (
    <div className="narrow"><div className="page-h" style={{ textAlign: "center" }}>
      <span className="avatar" style={{ width: 110, height: 110, fontSize: 44, margin: "0 auto 10px", overflow: "hidden", display: "grid", placeItems: "center" }}>{src ? <img src={src} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : (user.name || "أ")[0]}</span>
      <h1 style={{ fontSize: 28 }}>{user.name}</h1><p className="muted">{ROLE} · <span dir="ltr">{user.email || user.phone}</span></p>
      <div className="row" style={{ justifyContent: "center", marginTop: 8 }}>
        <label className="btn sm sec" style={{ cursor: "pointer" }}><I n="camera" />{busy ? "جارٍ الرفع..." : src ? "غيّر الصورة" : "أضف صورة"}<input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { photo(e.target.files?.[0]); e.target.value = ""; }} /></label>
        {src ? <button className="btn sm ghost" type="button" onClick={removePhoto}><I n="trash" />حذف الصورة</button> : null}</div>
</div>
      {user.email && user.email_verified === false ? <div className="notice err ver" role="status" style={{ marginBottom: 12 }}><div className="ver-t"><I n="envelope" /><span>إيميلك لسه متأكدش</span></div><button type="button" className="btn sm sec block" onClick={async () => { setErr(""); try { await api.post("/auth/email/resend"); setMsg("بعتنا لك رابط التأكيد على إيميلك."); } catch (x) { setErr(errorText(x)); } }}>ابعت رابط التأكيد</button></div> : null}
      {!editing ? <section className="card prof-view" aria-label="بياناتي">
        {msg ? <div className="notice ok"><I n="circle-check" /><span>{msg}</span></div> : null}{err ? <div className="notice err" role="alert"><I n="circle-exclamation" /><span>{err}</span></div> : null}
        <dl className="prof-dl">
          <div><dt>الاسم</dt><dd>{user.name}</dd></div>
          <div><dt>الإيميل</dt><dd dir="ltr">{user.email || "—"}</dd></div>
          <div><dt>الموبايل</dt><dd dir="ltr">{user.phone || "—"}</dd></div>
          {user.role === "customer" ? <><div><dt>السن</dt><dd>{user.age || "—"}</dd></div><div><dt>الوزن</dt><dd>{user.weight || "—"}</dd></div></> : null}
          <div><dt>نبذة عني</dt><dd>{user.bio || "—"}</dd></div>
        </dl>
        <div className="row" style={{ marginTop: 12 }}><button className="btn block" type="button" onClick={() => { setMsg(""); setErr(""); setEditing(true); }}><I n="user-pen" /> تعديل بياناتي</button></div>
      </section> :       <form className="card" onSubmit={save}>{msg ? <div className="notice ok"><I n="circle-check" /><span>{msg}</span></div> : null}{err ? <div className="notice err" role="alert"><I n="circle-exclamation" /><span>{err}</span></div> : null}
        <div className="fld"><label htmlFor="p-n">الاسم</label><input id="p-n" className="inp" value={f.name} onChange={set("name")} /></div>
        <div className="fld"><label htmlFor="p-e">الإيميل</label><input id="p-e" type="email" className="inp" dir="ltr" autoComplete="email" value={f.email} onChange={set("email")} /></div>
        {f.email.trim() && f.email.trim().toLowerCase() !== (user.email || "").toLowerCase() ? <div className="fld"><label htmlFor="p-ec">الباسورد الحالي (لتأكيد تغيير الإيميل)</label><input id="p-ec" type="password" className="inp" autoComplete="current-password" value={f.ecur} onChange={set("ecur")} /></div> : null}
        <div className="fld"><label htmlFor="p-p">الموبايل</label><input id="p-p" className="inp" dir="ltr" value={f.phone} onChange={set("phone")} /></div>
        <div className="fld"><label htmlFor="p-b">نبذة عني</label><textarea id="p-b" className="inp" maxLength={600} value={f.bio} onChange={set("bio")} placeholder="اكتب نبذة قصيرة عن نفسك..." /></div>
        {user.role === "customer" ? <div className="row"><div className="fld" style={{ flex: 1 }}><label htmlFor="p-a">السن</label><input id="p-a" className="inp" inputMode="numeric" dir="ltr" value={f.age} onChange={set("age")} /></div><div className="fld" style={{ flex: 1 }}><label htmlFor="p-w">الوزن (كجم)</label><input id="p-w" className="inp" inputMode="numeric" dir="ltr" value={f.weight} onChange={set("weight")} /></div></div> : null}
        <div className="row" style={{ marginTop: 12 }}><button className="btn block" type="submit">حفظ</button><button className="btn block sec" type="button" onClick={() => { setErr(""); setF((x) => ({ ...x, name: user.name, email: user.email || "", ecur: "", phone: user.phone || "", bio: user.bio || "", age: user.age ? String(user.age) : "", weight: user.weight ? String(user.weight) : "" })); setEditing(false); }}>إلغاء</button></div></form>}
      {user.is_specialist ? <DoctorCard /> : null}
      
      <section className="card" style={{ marginTop: 16 }}><button type="button" className="btn sec block" onClick={() => setPwOpen(true)}><I n="key" /> تغيير الباسورد</button>{pwMsg ? <div className="notice ok" role="status" style={{ marginTop: 10 }}><I n="circle-check" /><span>{pwMsg}</span></div> : null}</section>
      {pwOpen ? <BottomSheet label="تغيير الباسورد" onClose={() => setPwOpen(false)}>
        <form id="change-password" onSubmit={changePw}><h2 style={{ fontSize: 20, marginBottom: 4 }}><I n="key" /> تغيير الباسورد</h2><p className="muted" style={{ marginBottom: 12 }}>8 حروف على الأقل فيها حروف وأرقام. هيتسجل خروجك من باقي الأجهزة.</p>
        {pwErr ? <div className="notice err" role="alert"><I n="circle-exclamation" /><span>{pwErr}</span></div> : null}
        <div className="fld"><label htmlFor="p-c">الباسورد الحالي</label><input id="p-c" type="password" className="inp" value={f.cur} onChange={set("cur")} autoComplete="current-password" /></div>
        <div className="fld"><label htmlFor="p-pw">الباسورد الجديد</label><input id="p-pw" type="password" className="inp" value={f.pw} onChange={set("pw")} autoComplete="new-password" /></div>
        <div className="fld"><label htmlFor="p-pw2">تأكيد الباسورد الجديد</label><input id="p-pw2" type="password" className="inp" value={f.pw2} onChange={set("pw2")} autoComplete="new-password" /></div>
        <div className="row" style={{ marginTop: 12 }}><button className="btn block" type="submit" disabled={pwBusy || !f.cur || !f.pw || !f.pw2}>{pwBusy ? "جارٍ الحفظ..." : "حفظ الباسورد"}</button></div></form>
      </BottomSheet> : null}
    </div>
  );
}

/** A doctor's public card (the name, title, bio and photo clients see on the team section). */
function DoctorCard() {
  const [d, setD] = useState<{ name: string; title: string | null; bio: string | null; photo_url: string | null } | null>(null);
  const [m, setM] = useState(""); const [e, setE] = useState(""); const [busy, setBusy] = useState(false);
  useEffect(() => { api.get("/specialist/me").then((r) => setD(r.data)).catch(() => undefined); }, []);
  if (!d) return null;
  const save = async (ev: FormEvent) => { ev.preventDefault(); setM(""); setE(""); try { setD((await api.put("/specialist/me", { name: d.name, title: d.title || null, bio: d.bio || null })).data); setM("تم حفظ بطاقة الدكتور."); } catch (x) { setE(errorText(x)); } };
  const photo = async (f: File | undefined) => { if (!f) return; setBusy(true); setM(""); setE(""); try { setD((await postImage("/specialist/me/photo", "photo", f, { maxMb: 6 })).data as typeof d); setM("تم تحديث صورة الدكتور."); } catch (x) { setE(errorText(x)); } finally { setBusy(false); } };
  const src = d.photo_url ? new URL(d.photo_url, location.origin).pathname : null;
  return (<form className="card" onSubmit={save} style={{ marginTop: 16 }}><h2 style={{ fontSize: 20, marginBottom: 4 }}><I n="user-doctor" /> بطاقتي كدكتور</h2><p className="muted" style={{ marginBottom: 12 }}>دي اللي بتظهر للعملاء في صفحة فريق المركز.</p>
    {m ? <div className="notice ok" role="status"><I n="circle-check" /><span>{m}</span></div> : null}{e ? <div className="notice err" role="alert"><I n="circle-exclamation" /><span>{e}</span></div> : null}
    <div className="row" style={{ alignItems: "center", marginBottom: 10 }}>{src ? <img src={src} alt={d.name} width={64} height={64} style={{ borderRadius: "50%", objectFit: "cover" }} /> : <span className="avatar" style={{ width: 64, height: 64 }}><I n="user-doctor" /></span>}
      <label className="btn sm sec" style={{ cursor: "pointer" }}><I n="camera" />{busy ? "جارٍ الرفع..." : src ? "غيّر الصورة" : "أضف صورة"}<input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(ev) => { photo(ev.target.files?.[0]); ev.target.value = ""; }} /></label></div>
    <div className="fld"><label htmlFor="d-n">الاسم الظاهر</label><input id="d-n" className="inp" value={d.name} onChange={(ev) => setD({ ...d, name: ev.target.value })} /></div>
    <div className="fld"><label htmlFor="d-t">التخصص / اللقب</label><input id="d-t" className="inp" value={d.title || ""} onChange={(ev) => setD({ ...d, title: ev.target.value })} /></div>
    <div className="fld"><label htmlFor="d-b">نبذة</label><textarea id="d-b" className="inp" maxLength={1000} value={d.bio || ""} onChange={(ev) => setD({ ...d, bio: ev.target.value })} /></div>
    <div className="row" style={{ marginTop: 12 }}><button className="btn" type="submit">حفظ البطاقة</button></div></form>);
}

/* ───────── دليل الحجامة — نفس تقسيم صفحة الموقع الحي ───────── */
const GUIDE = [
  {
    t: "ما هي الحجامة",
    p: "الحجامة تقنية علاجية قديمة تعتمد على تحسين الدورة الدموية عبر سحب دم بكميات بسيطة لتنشيط الجسم.",
  },
  {
    t: "كيفية عمل الحجامة",
    list: ["تعقيم شامل للأدوات", "وضع الكؤوس لخلق شفط قوي", "خدوش سطحية دقيقة", "سحب الدم بكميات صغيرة", "تنظيف وتعقيم بعد الانتهاء"],
    note: "لا تُجرى إلا على يد مختص محترف.",
  },
  { t: "قبل الحجامة", list: ["تجنب الأكل الثقيل", "شرب الماء بكثرة", "تجنب مميعات الدم", "الراحة النفسية"] },
  { t: "بعد الحجامة", list: ["راحة 24 ساعة", "تجنب الرياضة", "شرب سوائل كثيرة", "تجنب الماء الساخن"] },
];

export function Guide() {
  const { link } = useCenter();
  return (
    <div className="narrow">
      <div className="page-h">
        <h1>دليل الحجامة</h1>
        <p className="muted">قبل - أثناء - بعد الحجامة</p>
      </div>
      {GUIDE.map((g) => (
        <div className="card" key={g.t} style={{ marginBottom: 14 }}>
          <h3>{g.t}</h3>
          {g.p ? <p>{g.p}</p> : null}
          {g.list ? (
            <ul className="guide-list">
              {g.list.map((li) => <li key={li}>{li}</li>)}
            </ul>
          ) : null}
          {g.note ? <div className="guide-note"><I n="triangle-exclamation" /> {g.note}</div> : null}
        </div>
      ))}
      <div className="row" style={{ justifyContent: "center", marginTop: 18 }}>
        <Link className="btn" to={link("/book")}><I n="calendar-check" /> احجز جلستك</Link>
      </div>
    </div>
  );
}

/* ───────── استشارة — نفس مكانها في الموقع الحي (قسم قبل الفوتر) ───────── */
interface KC { id: number; type: string; message: string | null; doctor_reply: string | null; status: string; created_at: string }
const KINDS: [string, string, string][] = [["chat", "محادثة", "comments"], ["voice", "مكالمة صوتية", "phone"], ["video", "مكالمة فيديو", "video"]];
const KIND_NAME: Record<string, string> = { voice: "مكالمة صوتية", chat: "محادثة", video: "مكالمة فيديو" };

export function Consult() {
  const { user } = useAuth();
  const { link, center } = useCenter();
  const [type, setType] = useState("chat");
  const [name, setName] = useState(user?.name || "");
  const [phone, setPhone] = useState((user as { phone?: string | null } | null)?.phone || "");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const [rows, setRows] = useState<KC[] | null>(null);

  const load = () => {
    if (!user) { setRows(null); return; }
    api.get<KC[]>("/consultations/my").then((r) => setRows(r.data)).catch(() => setRows([]));
  };
  useEffect(load, [user?.id]);

  if (!user) {
    return (
      <div className="narrow">
        <div className="page-h">
          <h1>{siteTextOverride(center?.content, "consult_title") || "استشارة متخصصة"}</h1>
          <p className="muted">{siteTextOverride(center?.content, "consult_sub") || "تحدث مع أحد متخصصينا واحصل على رد مباشر خلال وقت قصير"}</p>
        </div>
        <div className="consult-card">
          <div className="lock"><I n="lock" /></div>
          <h3>يجب تسجيل الدخول أولاً</h3>
          <p>لإرسال استشارة أو متابعة ردودك</p>
          <Link className="btn" to={link("/login")}><I n="right-to-bracket" /> تسجيل الدخول</Link>
        </div>
      </div>
    );
  }

  const send = async (e: FormEvent) => {
    e.preventDefault();
    setErr(""); setOk("");
    if (!name.trim()) { setErr("اكتب اسمك."); return; }
    setBusy(true);
    try {
      await api.post("/consultations", { type, name: name.trim(), phone: phone.trim() || null, message: msg.trim() || null });
      setOk("تم إرسال استشارتك، وفريق المركز هيرد عليك في أقرب وقت.");
      setMsg("");
      load();
    } catch (x) { setErr(errorText(x)); }
    setBusy(false);
  };

  return (
    <div className="narrow">
      <div className="page-h">
        <h1>{siteTextOverride(center?.content, "consult_title") || "استشارة متخصصة"}</h1>
        <p className="muted">{siteTextOverride(center?.content, "consult_sub") || "تحدث مع أحد متخصصينا واحصل على رد مباشر خلال وقت قصير"}</p>
      </div>
      <form className="card" onSubmit={send}>
        <h3>استشارة جديدة</h3>
        <div className="seg" role="radiogroup" aria-label="نوع الاستشارة" style={{ display: "flex", gap: 8, margin: "10px 0 14px", flexWrap: "wrap" }}>
          {KINDS.map(([v, l, ic]) => (
            <button key={v} type="button" role="radio" aria-checked={type === v} className={`btn sm ${type === v ? "" : "sec"}`} onClick={() => setType(v)}>
              <I n={ic} /> {l}
            </button>
          ))}
        </div>
        <label className="fld"><span>الاسم</span><input className="inp" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} /></label>
        <label className="fld" style={{ marginTop: 10 }}><span>الموبايل (اختياري)</span><input className="inp" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} /></label>
        <label className="fld" style={{ marginTop: 10 }}><span>رسالتك</span><textarea className="inp" rows={4} value={msg} onChange={(e) => setMsg(e.target.value)} maxLength={2000} placeholder="اكتب استشارتك بالتفصيل" /></label>
        {err ? <div className="notice err" role="alert" style={{ marginTop: 10 }}><I n="circle-exclamation" /><span>{err}</span></div> : null}
        {ok ? <div className="notice ok" style={{ marginTop: 10 }}><I n="circle-check" /><span>{ok}</span></div> : null}
        <button className="btn block" style={{ marginTop: 12 }} disabled={busy}>{busy ? "بيتبعت..." : "إرسال الاستشارة"}</button>
      </form>
      {rows && rows.length ? (
        <div className="card" style={{ marginTop: 14 }}>
          <h3>استشاراتي</h3>
          {rows.map((c) => (
            <article key={c.id} style={{ borderTop: "1px solid var(--line)", paddingTop: 10, marginTop: 10 }}>
              <div className="h"><b>{KIND_NAME[c.type] || c.type}</b><span className={`tag ${c.doctor_reply ? "ok" : "warn"}`}>{c.doctor_reply ? "اترد عليها" : "مستنية الرد"}</span></div>
              {c.message ? <p className="muted" style={{ margin: "6px 0" }}>{c.message}</p> : null}
              {c.doctor_reply ? <div className="notice ok">{c.doctor_reply}</div> : null}
            </article>
          ))}
        </div>
      ) : null}
    </div>
  );
}
