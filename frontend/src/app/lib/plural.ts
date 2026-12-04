/** Arabic month and weekday names with Latin digits: the admin never shows Arabic-Indic numerals. */
export const AR_LOCALE = "ar-EG-u-nu-latn";

/** Arabic plural agreement for a counted noun: 1 نتيجة، 2 نتيجتان، 3–10 نتائج، 11+ نتيجة. */
export const arCount = (n: number, f: { one: string; two: string; few: string; many: string }) => {
  const v = Math.abs(Math.trunc(Number(n) || 0));
  const t = v % 100;
  const word = t === 1 ? f.one : t === 2 ? f.two : t >= 3 && t <= 10 ? f.few : f.many;
  return `${v.toLocaleString("en-US")} ${word}`;
};
