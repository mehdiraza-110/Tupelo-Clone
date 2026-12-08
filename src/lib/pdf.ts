import "server-only";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

/** The built-in PDF fonts only cover Latin-1; anything else would throw, so replace it. */
const latin = (v: string) => v.replace(/[^\x20-\x7e -ÿ]/g, "?");

type Box = { page: number; x: number; y: number };

/**
 * Draws a typed signature at each box (x/y are the box CENTRE as % of the page from the top-left, the same
 * coordinates the template editor stores) plus a one-line audit footer on the signed pages.
 */
export async function stampSignature(pdf: Buffer, boxes: Box[], name: string, signedAt: Date, auditLine: string) {
  const doc = await PDFDocument.load(pdf, { ignoreEncryption: false });
  const script = await doc.embedFont(StandardFonts.TimesRomanItalic);
  const small = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  const when = signedAt.toISOString().replace("T", " ").slice(0, 16) + " UTC";
  const done = new Set<number>();
  for (const b of boxes) {
    const page = pages[Math.min(Math.max(b.page, 1), pages.length) - 1];
    const { width, height } = page.getSize();
    const cx = (b.x / 100) * width, cy = height - (b.y / 100) * height;
    const text = latin(name);
    let size = 20; while (size > 9 && script.widthOfTextAtSize(text, size) > width * 0.4) size -= 1;
    const w = script.widthOfTextAtSize(text, size);
    page.drawText(text, { x: cx - w / 2, y: cy - 2, size, font: script, color: rgb(0.05, 0.1, 0.45) });
    page.drawLine({ start: { x: cx - Math.max(w, 90) / 2 - 6, y: cy - 6 }, end: { x: cx + Math.max(w, 90) / 2 + 6, y: cy - 6 }, thickness: 0.6, color: rgb(0.3, 0.3, 0.3) });
    page.drawText(latin(`Signed ${when}`), { x: cx - Math.max(w, 90) / 2 - 6, y: cy - 16, size: 7, font: small, color: rgb(0.35, 0.35, 0.35) });
    done.add(pages.indexOf(page));
  }
  for (const i of done) pages[i].drawText(latin(auditLine).slice(0, 150), { x: 24, y: 14, size: 6.5, font: small, color: rgb(0.45, 0.45, 0.45) });
  return Buffer.from(await doc.save());
}

/** Stamps a small grey line at the bottom of every page naming who the copy was issued to. */
export async function watermarkPdf(pdf: Buffer, text: string) {
  const doc = await PDFDocument.load(pdf);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const t = latin(text).slice(0, 140);
  for (const page of doc.getPages()) page.drawText(t, { x: 24, y: 24, size: 8, font, color: rgb(0.45, 0.45, 0.45) });
  return Buffer.from(await doc.save());
}
