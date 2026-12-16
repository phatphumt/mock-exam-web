import fs from "node:fs/promises";
import path from "node:path";
import { del } from "@vercel/blob";

export async function permanentlyDeletePdfUrl(url: string | null | undefined): Promise<boolean> {
  const clean = (url || "").trim();
  if (!clean) return false;

  // 1. Delete from Vercel Blob if it's a Blob URL
  if (clean.includes("blob.vercel-storage.com")) {
    const token = process.env.BLOB_READ_WRITE_TOKEN?.trim();
    if (token) {
      try {
        await del(clean, { token });
        return true;
      } catch (err) {
        console.error("Failed to delete Vercel Blob PDF:", clean, err);
      }
    }
    return false;
  }

  // 2. Delete from local public/pdfs/ when running on writable local disk
  if (clean.startsWith("/pdfs/")) {
    try {
      const rel = clean.replace(/^\/+/, "");
      const fullPath = path.resolve(process.cwd(), "public", rel);
      const pdfRoot = path.resolve(process.cwd(), "public", "pdfs");
      if (fullPath.startsWith(pdfRoot)) {
        await fs.unlink(fullPath);
        return true;
      }
    } catch {
      // On Vercel read-only filesystem or already deleted, middleware enforces 410 Gone
    }
  }

  return false;
}
