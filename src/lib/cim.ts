import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";

export type CimFacts = {
  name: string; industry: string; city: string; asking: number; revenue: number; cashFlow: number; ebitda: number;
  headline: string; description: string; tags: string[]; broker: string; brokerEmail: string; firm: string;
};
export type CimSection = { heading: string; body: string };

const usd = (n: number) => (n > 0 ? new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n) : "Not provided");

export const SYSTEM_PROMPT = `You write Confidential Information Memorandums (CIMs) for business brokers. A CIM presents a business for sale to a qualified buyer who has signed an NDA.
Rules:
- Use ONLY the facts in the JSON the user provides. Never invent numbers, years, employee counts, customers, locations, awards or claims.
- If a section needs information that was not provided, write one sentence saying the broker will supply it, starting with "To be provided:". Do not guess.
- Professional, factual, neutral tone. No hype words ("amazing", "once-in-a-lifetime"). No markdown, no bullet characters other than "- ".
- Return ONLY a JSON array of objects {"heading": string, "body": string}. Use these headings in order: Executive Summary, Business Overview, Products and Services, Market and Customers, Operations and Employees, Financial Summary, Growth Opportunities, Reason for Sale, Transaction Overview.
- Financial Summary must restate exactly the figures provided (asking price, revenue, cash flow, EBITDA) and note that detailed financials are available in the data room.
- Bodies are plain text; separate paragraphs with a blank line.`;

export function promptFor(f: CimFacts) {
  return `Company facts (JSON):\n${JSON.stringify({
    businessName: f.name, industry: f.industry || null, location: f.city || null, askingPrice: usd(f.asking), annualRevenue: usd(f.revenue), cashFlowSDE: usd(f.cashFlow), ebitda: usd(f.ebitda),
    listingHeadline: f.headline || null, listingDescription: f.description || null, tags: f.tags, brokerageContact: { name: f.broker, email: f.brokerEmail, firm: f.firm },
  }, null, 2)}`;
}

/** Calls the Anthropic Messages API. Throws a user-presentable Error. */
export async function generateSections(f: CimFacts): Promise<CimSection[]> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("AI isn't set up on this server (ANTHROPIC_API_KEY is missing).");
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST", headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: process.env.CIM_MODEL || "claude-sonnet-5-5", max_tokens: 4000, system: SYSTEM_PROMPT, messages: [{ role: "user", content: promptFor(f) }] }),
    signal: AbortSignal.timeout(90_000),
  });
  if (!res.ok) throw new Error(res.status === 401 ? "The AI key was rejected." : res.status === 429 ? "The AI service is busy. Try again in a minute." : `The AI service returned an error (${res.status}).`);
  const j = (await res.json()) as { content?: { type: string; text?: string }[] };
  return parseSections(j.content?.filter((c) => c.type === "text").map((c) => c.text ?? "").join("") ?? "");
}

export function parseSections(raw: string): CimSection[] {
  const json = /\[[\s\S]*\]/.exec(raw)?.[0];
  if (!json) throw new Error("The AI reply wasn't in the expected format. Try again.");
  let arr: unknown;
  try { arr = JSON.parse(json); } catch { throw new Error("The AI reply wasn't in the expected format. Try again."); }
  const out = (Array.isArray(arr) ? arr : []).flatMap((x): CimSection[] => {
    const o = x as { heading?: unknown; body?: unknown };
    return typeof o?.heading === "string" && typeof o?.body === "string" && o.heading.trim() && o.body.trim() ? [{ heading: o.heading.trim().slice(0, 100), body: o.body.trim().slice(0, 6000) }] : [];
  });
  if (out.length < 3) throw new Error("The AI reply was incomplete. Try again.");
  return out.slice(0, 12);
}

const latin = (v: string) => v.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/…/g, "...").replace(/[^\x20-\x7e -ÿ\n]/g, "?");

function wrap(text: string, font: PDFFont, size: number, max: number) {
  const lines: string[] = [];
  for (const para of latin(text).split("\n")) {
    if (!para.trim()) { lines.push(""); continue; }
    let line = "";
    for (const word of para.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) > max && line) { lines.push(line); line = word; } else line = next;
    }
    lines.push(line);
  }
  return lines;
}

/** Plain, clean PDF: cover block, then each section. US Letter, 1-inch margins. */
export async function renderCimPdf(f: CimFacts, sections: CimSection[]) {
  const doc = await PDFDocument.create();
  const reg = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const W = 612, H = 792, M = 72, MAXW = W - 2 * M;
  let page = doc.addPage([W, H]); let y = H - M;
  const ensure = (need: number) => { if (y - need < M) { page = doc.addPage([W, H]); y = H - M; } };
  const draw = (text: string, font: PDFFont, size: number, color = rgb(0.1, 0.1, 0.1), lead = 1.4) => {
    for (const ln of wrap(text, font, size, MAXW)) { ensure(size * lead); if (ln) page.drawText(ln, { x: M, y: y - size, size, font, color }); y -= size * lead; }
  };
  draw("CONFIDENTIAL INFORMATION MEMORANDUM", bold, 10, rgb(0.4, 0.4, 0.4)); y -= 6;
  draw(f.name, bold, 26); y -= 4;
  draw([f.industry, f.city].filter(Boolean).join(" | "), reg, 12, rgb(0.35, 0.35, 0.35)); y -= 14;
  draw("Draft prepared with AI assistance from the facts entered in the CRM. Broker review is required before distribution.", reg, 8.5, rgb(0.55, 0.35, 0.1)); y -= 16;
  for (const s of sections) {
    ensure(60); y -= 8;
    draw(s.heading, bold, 14); y -= 2;
    draw(s.body, reg, 10.5, rgb(0.15, 0.15, 0.15), 1.5); y -= 8;
  }
  ensure(60); y -= 10;
  draw(`Contact: ${f.broker}${f.firm ? `, ${f.firm}` : ""}${f.brokerEmail ? ` | ${f.brokerEmail}` : ""}`, reg, 9.5, rgb(0.3, 0.3, 0.3));
  const pages = doc.getPages();
  pages.forEach((p, i) => p.drawText(latin(`Confidential - ${f.name} - Page ${i + 1} of ${pages.length}`), { x: M, y: 36, size: 8, font: reg, color: rgb(0.5, 0.5, 0.5) }));
  return Buffer.from(await doc.save());
}
