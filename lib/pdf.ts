import "server-only";

export interface ExtractedPdf {
  text: string;
  numPages: number;
}

/**
 * Extract text from a PDF buffer.
 *
 * We import the implementation module directly (`pdf-parse/lib/pdf-parse.js`)
 * rather than the package index, because the index runs debug code on import
 * that tries to read a bundled test PDF and crashes under Next.js.
 */
export async function extractPdfText(buffer: Buffer): Promise<ExtractedPdf> {
  // Dynamic import keeps pdf-parse out of any non-Node bundle.
  const mod = await import("pdf-parse/lib/pdf-parse.js");
  const pdfParse = (mod.default ?? mod) as (
    data: Buffer,
  ) => Promise<{ text: string; numpages: number }>;

  const result = await pdfParse(buffer);
  const text = (result.text ?? "").replace(/\n{3,}/g, "\n\n").trim();
  return { text, numPages: result.numpages ?? 0 };
}

/**
 * Split long text into chunks that comfortably fit a model context window.
 * Splits on paragraph boundaries where possible.
 */
export function chunkText(text: string, maxChars = 12000): string[] {
  if (text.length <= maxChars) return [text];
  const paragraphs = text.split(/\n{2,}/);
  const chunks: string[] = [];
  let current = "";
  for (const para of paragraphs) {
    if ((current + "\n\n" + para).length > maxChars && current) {
      chunks.push(current.trim());
      current = "";
    }
    if (para.length > maxChars) {
      // Hard-split an oversized paragraph.
      for (let i = 0; i < para.length; i += maxChars) {
        chunks.push(para.slice(i, i + maxChars).trim());
      }
    } else {
      current = current ? current + "\n\n" + para : para;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
}
