import "server-only";
import { extractText, getDocumentProxy } from "unpdf";

/** Decides the type from the file's own bytes, not from its name. */
export function sniff(b: Uint8Array): { mime: string; ext: string } | null {
  const starts = (...x: number[]) => x.every((v, i) => b[i] === v);
  if (starts(0x25, 0x50, 0x44, 0x46)) return { mime: "application/pdf", ext: "pdf" };
  if (starts(0xff, 0xd8, 0xff)) return { mime: "image/jpeg", ext: "jpg" };
  if (starts(0x89, 0x50, 0x4e, 0x47)) return { mime: "image/png", ext: "png" };
  return null;
}
export async function readPages(bytes: Uint8Array): Promise<string[]> {
  // The reader takes over the buffer it is given, so it gets a copy.
  const pdf = await getDocumentProxy(bytes.slice());
  const { text } = await extractText(pdf, { mergePages: false });
  return text;
}
