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
  { k: "cta_title", label: "عنوان شريط الحجز في آخر الصفحة", def: "جاهز تبدأ رحلة الاستشفاء؟", long: true },
  { k: "cta_sub", label: "نص شريط الحجز", def: "احجز جلستك في دقيقة واحدة، وفريقنا هيتواصل معاك لتأكيد الموعد.", long: true },
  { k: "cta_btn", label: "زرار شريط الحجز", def: "احجز الآن" },
  { k: "cta_wa", label: "زرار واتساب في شريط الحجز", def: "واتساب" },
  { k: "stat_1", label: "وصف الرقم ١ (الخدمات)", def: "خدمة علاجية" },
  { k: "stat_2", label: "وصف الرقم ٢ (الأخصائيين)", def: "أخصائي معتمد" },
  { k: "stat_3", label: "وصف الرقم ٣ (الفروع)", def: "فرع لخدمتك" },
  { k: "stat_4", label: "وصف الرقم ٤ (سنين الخبرة)", def: "سنة خبرة" },
  { k: "consult_title", label: "عنوان قسم الاستشارة", def: "استشارة متخصصة" },
  { k: "consult_sub", label: "نص قسم الاستشارة", def: "تحدث مع أحد متخصصينا واحصل على رد مباشر خلال وقت قصير", long: true },
  { k: "svc_btn", label: "زرار الحجز جوه كارت الخدمة", def: "احجز الآن" },
  { k: "services_page_title", label: "عنوان صفحة الخدمات", def: "خدماتنا" },
  { k: "services_page_sub", label: "نص صفحة الخدمات", def: "اختر جلستك واحجز في دقيقة" },
  { k: "book_step1", label: "عنوان خطوة الحجز ١", def: "اختر الخدمة" },
  { k: "book_step2", label: "عنوان خطوة الحجز ٢", def: "اختر الموعد" },
  { k: "book_step3", label: "عنوان خطوة الحجز ٣", def: "بياناتك والتأكيد" },
  { k: "footer_btn_book", label: "زرار الحجز في الفوتر", def: "احجز جلستك" },
  { k: "footer_btn_wa", label: "زرار واتساب في الفوتر", def: "كلمنا واتساب" },
  { k: "footer_col_services", label: "عنوان عمود الخدمات", def: "الخدمات" },
  { k: "footer_col_links", label: "عنوان عمود الروابط", def: "روابط مهمة" },
  { k: "footer_col_contact", label: "عنوان عمود التواصل", def: "تواصل معنا" },
  { k: "footer_map", label: "نص رابط الخريطة", def: "الموقع على الخريطة" },
  { k: "footer_note", label: "نص أسفل الموقع (اكتب {name} لاسم المركز و{year} للسنة)", def: "جميع الحقوق محفوظة © {year} · {name}", long: true },
];

export const textDefault = (k: string) => SITE_TEXTS.find((x) => x.k === k)?.def || "";

/** النص اللي الأدمن كتبه فعلًا، أو null لو الخانة فاضية (عشان الافتراضي يشتغل). */
export function siteTextOverride(content: Record<string, unknown> | null | undefined, k: string): string | null {
  const t = (content?.texts || {}) as Record<string, unknown>;
  const v = t[k];
  return typeof v === "string" && v.trim() ? v : null;
}

/** النص المحفوظ للمركز، وإلا الافتراضي. */
export function siteText(content: Record<string, unknown> | null | undefined, k: string): string {
  const t = (content?.texts || {}) as Record<string, unknown>;
  const v = t[k];
  return typeof v === "string" && v.trim() ? v : textDefault(k);
}
