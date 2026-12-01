export const I = ({ n, brand }: { n: string; brand?: boolean }) => <i className={`fa-${brand ? "brands" : "solid"} fa-${n}`} aria-hidden="true" />;
export const num = (n: number | string) => Number(n).toLocaleString("ar-EG");
export const money = (n: number) => `${num(n)} ج.م`;
export const CAT: Record<string, string> = { cupping: "الحجامة", massage: "المساج", recovery: "الريكافري", other: "جلسات خاصة" };
export const catName = (k: string | null) => (k && CAT[k]) || k || "خدمات";

/** Service names in the old data carry emoji; the design shows clean text. */
export const clean = (t: string | null | undefined) => (t || "").replace(/[\p{Extended_Pictographic}\u200d\ufe0f]/gu, "").trim();
