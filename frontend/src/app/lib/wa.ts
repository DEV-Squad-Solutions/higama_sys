/** wa.me link for a center's WhatsApp number. 01xxxxxxxxx (Egypt) becomes 201xxxxxxxxx; a number with a country code is kept. */
export const waLink = (n: string | null | undefined): string | null => {
  let d = (n || "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  else if (d.startsWith("0")) d = "20" + d.slice(1);
  return d.length >= 8 ? `https://wa.me/${d}` : null;
};
