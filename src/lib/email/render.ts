import "server-only";
import { appUrl } from "@/lib/env";
import { unsubSig } from "@/lib/token";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export type MergeCtx = { firstName: string; fullName: string; emailAddress: string; listingHeadline: string; listingAskingPrice: string };
export const fillMerge = (text: string, ctx: Partial<MergeCtx>) =>
  text.replace(/\{\{(\w+)\}\}/g, (_, k: string) => (ctx as Record<string, string>)[k] ?? "");

export type ListingCard = { name: string; city: string; revenue: number; cashFlow: number; url: string };
export type RenderInput = {
  title?: string;
  body: string;
  ctx: Partial<MergeCtx>;
  cta?: { label: string; url: string };
  listingLine?: string;
  cards?: ListingCard[];
  signature: string;
  /** Tenant name for the footer, and an absolute logo URL (uploaded PNG/JPG/WebP only; SVG isn't supported by mail clients). */
  brandName: string;
  logoUrl?: string;
  /** Hex colors for buttons (validated upstream as #rrggbb). */
  primary?: string;
  primaryFg?: string;
  contactId: string;
  unsubscribe: boolean;
};

const money = (n: number) => (n >= 1e6 ? `$${(n / 1e6).toFixed(2)}m` : `$${Math.round(n / 1e3)}k`);

/** Every user-supplied string is HTML-escaped; merge values are substituted before escaping. */
export function renderEmail(i: RenderInput) {
  const body = fillMerge(i.body, i.ctx);
  const btn = `background:${i.primary ?? "#000000"};color:${i.primaryFg ?? "#ffffff"}`;
  const title = i.title ? fillMerge(i.title, i.ctx) : "";
  const sig = i.signature.trim().split("\n").map(esc).join("<br>");
  const unsubUrl = `${appUrl()}/unsubscribe/${i.contactId}/${unsubSig(i.contactId)}`;

  const cells = (i.cards ?? []).map(
    (c) => `<td style="width:50%;padding:6px;vertical-align:top"><div style="border:1px solid #e5e5e5;border-radius:8px;padding:12px;font:13px Arial,sans-serif">
<div style="font-weight:700">${esc(c.name)}</div><div style="color:#737373">${esc(c.city)}</div>
<div style="margin-top:6px;color:#737373">Revenue <b style="color:#000">${money(c.revenue)}</b></div>
<div style="color:#737373">Cash Flow <b style="color:#000">${money(c.cashFlow)}</b></div>
<a href="${esc(c.url)}" style="display:block;margin-top:8px;${btn};text-align:center;padding:8px;border-radius:4px;text-decoration:none">View Listing</a></div></td>`,
  );
  const rows: string[] = [];
  for (let k = 0; k < cells.length; k += 2) rows.push(`<tr>${cells[k]}${cells[k + 1] ?? "<td></td>"}</tr>`);

  const html = `<!doctype html><html><body style="margin:0;background:#fff;color:#111"><div style="max-width:600px;margin:0 auto;padding:24px;font:15px/1.6 Georgia,serif">
${title ? `<h2 style="font:600 24px Arial,sans-serif;margin:0 0 12px">${esc(title)}</h2>` : ""}
<p style="margin:0 0 16px">${esc(body).replace(/\n/g, "<br>")}</p>
${i.listingLine ? `<p style="margin:0 0 12px;font-size:13px">Listing of interest:<br>${esc(i.listingLine)}</p>` : ""}
${i.cta ? `<p style="margin:0 0 20px"><a href="${esc(i.cta.url)}" style="${btn};padding:10px 18px;border-radius:4px;text-decoration:none;font:600 14px Arial,sans-serif">${esc(i.cta.label)}</a></p>` : ""}
${rows.length ? `<table style="width:100%;border-collapse:collapse;margin:0 0 16px">${rows.join("")}</table>` : ""}
<p style="margin:24px 0 0;font-size:13px">${sig}</p>
${i.logoUrl ? `<p style="margin:8px 0 0"><img src="${esc(i.logoUrl)}" alt="${esc(i.brandName)}" height="32" style="height:32px;width:auto"></p>` : ""}
${i.unsubscribe ? `<p style="margin:20px 0 0;font:11px Arial,sans-serif;color:#a3a3a3">Not interested in these emails? <a href="${esc(unsubUrl)}" style="color:#a3a3a3">Unsubscribe</a> · ${esc(i.brandName)}</p>` : ""}
</div></body></html>`;

  const text = [title, body, i.listingLine && `Listing of interest: ${i.listingLine}`, i.cta && `${i.cta.label}: ${i.cta.url}`, i.signature, i.unsubscribe && `Unsubscribe: ${unsubUrl}`]
    .filter(Boolean)
    .join("\n\n");
  return { html, text };
}
