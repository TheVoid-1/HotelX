/**
 * Hisob-varaqani chop etish: faqat hujjatning o'zi alohida (ko'rinmas) oynaga
 * chiqariladi, shuning uchun sahifaning menyu, tugma va ramkalari chekka tushmaydi.
 */
export interface PayslipPrintData {
  title: string;
  subtitle: string;
  status?: string;
  lines: { label: string; value: string; strong?: boolean }[];
  totalLabel: string;
  totalValue: string;
  notes?: { label: string; value: string }[];
  notesTitle?: string;
}

const esc = (v: string) =>
  v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function printPayslip(d: PayslipPrintData) {
  const iframe = document.createElement("iframe");
  iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }

  const rows = d.lines
    .map(
      (l) =>
        `<tr><td>${esc(l.label)}</td><td class="r${l.strong ? " b" : ""}">${esc(l.value)}</td></tr>`
    )
    .join("");
  const notes = (d.notes ?? []).length
    ? `<div class="h">${esc(d.notesTitle ?? "Qaydlar")}</div><table>${(d.notes ?? [])
        .map((n) => `<tr><td>${esc(n.label)}</td><td class="r">${esc(n.value)}</td></tr>`)
        .join("")}</table>`
    : "";

  doc.open();
  doc.write(`<!DOCTYPE html><html lang="uz"><head><meta charset="utf-8" />
<title>${esc(d.title)}</title>
<style>
  @page { margin: 14mm; }
  body { font-family: Arial, sans-serif; color: #0f172a; max-width: 520px; margin: 0 auto; }
  .brand { font-size: 18px; font-weight: 700; letter-spacing: 0.12em; }
  .sub { font-size: 10px; color: #475569; text-transform: uppercase; letter-spacing: 0.15em; margin-top: 2px; }
  h1 { font-size: 15px; margin: 16px 0 2px; }
  .meta { font-size: 11.5px; color: #475569; }
  table { width: 100%; border-collapse: collapse; font-size: 12.5px; margin-top: 8px; }
  td { padding: 6px 0; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
  .r { text-align: right; } .b { font-weight: 700; }
  .total td { font-size: 15px; font-weight: 700; border-bottom: 0; border-top: 2px solid #0f172a; padding-top: 10px; }
  .h { font-size: 10px; text-transform: uppercase; letter-spacing: 0.08em; color: #475569; margin-top: 18px; }
</style></head><body>
<div class="brand">HOTELX</div><div class="sub">Boshqaruv Tizimi</div>
<h1>${esc(d.title)}</h1>
<div class="meta">${esc(d.subtitle)}${d.status ? ` · ${esc(d.status)}` : ""}</div>
<table>${rows}<tr class="total"><td>${esc(d.totalLabel)}</td><td class="r">${esc(d.totalValue)}</td></tr></table>
${notes}
</body></html>`);
  doc.close();
  iframe.contentWindow?.focus();
  iframe.contentWindow?.print();
  setTimeout(() => {
    if (document.body.contains(iframe)) document.body.removeChild(iframe);
  }, 1500);
}
