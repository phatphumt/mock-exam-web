import { revalidatePath } from "next/cache";

export function revalidateExamCaches(slug?: string) {
  try {
    revalidatePath("/");
    if (slug) {
      revalidatePath(`/exams/${slug}`);
      revalidatePath(`/share/${slug}`);
    }
  } catch {
    // No-op when invoked outside a Next.js request context (e.g., CLI migration script)
  }
}
