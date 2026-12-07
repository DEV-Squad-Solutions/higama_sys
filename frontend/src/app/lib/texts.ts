/** نصوص الموقع اللي الأدمن يقدر يعدّلها لكل مركز (content.texts). */
export type SiteText = { k: string; label: string; def: string; long?: boolean };

export const SITE_TEXTS: SiteText[] = [
  { k: "hero_title", label: "العنوان الكبير في أول الصفحة", def: "جلسات احترافية بأيدي خبراء معتمدين", long: true },
  { k: "hero_sub", label: "السطر التحتي في أول الصفحة", def: "رعاية متكاملة للحجامة والعلاج الطبيعي — احجز جلستك في دقيقة واحدة.", long: true },
  { k: "btn_book", label: "زرار الحجز", def: "احجز جلستك الآن" },
  { k: "btn_call", label: "زرار التواصل", def: "تواصل معنا" },
  { k: "btn_wa", label: "زرار واتساب", def: "واتساب" },
  { k: "badge_1", label: "ميزة ١ (تحت الأزرار)", def: "أخصائيون معتمدون" },
  { k: "badge_2", label: "ميزة ٢", def: "تعقيم وأمان" },
  { k: "badge_3", label: "ميزة ٣", def: "مواعيد مرنة" },
  { k: "footer_note", label: "نص أسفل الموقع (اكتب {name} لاسم المركز و{year} للسنة)", def: "جميع الحقوق محفوظة © {year} · {name}", long: true },
];

export const textDefault = (k: string) => SITE_TEXTS.find((x) => x.k === k)?.def || "";

/** النص المحفوظ للمركز، وإلا الافتراضي. */
export function siteText(content: Record<string, unknown> | null | undefined, k: string): string {
  const t = (content?.texts || {}) as Record<string, unknown>;
  const v = t[k];
  return typeof v === "string" && v.trim() ? v : textDefault(k);
}
