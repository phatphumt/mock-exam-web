import { ImageResponse } from "next/og";
import { notFound } from "next/navigation";
import { getExamBySlug } from "@/lib/exam-service";

export const alt = "ข้อสอบจาก phatphummock888";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

const SITE = "phatphummock888";

/** Loads only the glyphs this image needs, as a static font the renderer can read. */
async function loadFont(weight: 500 | 800, text: string): Promise<ArrayBuffer | null> {
  try {
    const css = await fetch(
      `https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@${weight}&text=${encodeURIComponent(text)}`
    ).then((r) => r.text());
    const src = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype|woff)'\)/)?.[1];
    if (!src) return null;
    const res = await fetch(src);
    return res.ok ? await res.arrayBuffer() : null;
  } catch {
    return null;
  }
}

export default async function ShareImage({ params }: { params: Promise<{ slug: string }> }) {
  const exam = await getExamBySlug((await params).slug);
  if (!exam) notFound();

  const detail = `${exam.subject}  ${exam.questionCount} ข้อ`;
  const [bold, regular] = await Promise.all([
    loadFont(800, exam.title),
    loadFont(500, SITE + detail),
  ]);
  const fonts = [
    ...(bold ? [{ name: "Thai", data: bold, weight: 800 as const }] : []),
    ...(regular ? [{ name: "Thai", data: regular, weight: 500 as const }] : []),
  ];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "#ffffff",
          color: "#000000",
          fontFamily: "Thai",
          fontWeight: 500,
          fontSize: 38,
        }}
      >
        <div style={{ display: "flex" }}>{SITE}</div>
        <div
          style={{
            display: "flex",
            fontWeight: 800,
            fontSize: exam.title.length > 45 ? 72 : exam.title.length > 24 ? 96 : 128,
            lineHeight: 1.25,
          }}
        >
          {exam.title}
        </div>
        <div style={{ display: "flex", borderTop: "6px solid #000000", paddingTop: 28 }}>
          {detail}
        </div>
      </div>
    ),
    {
      ...size,
      fonts: fonts.length > 0 ? fonts : undefined,
      // The default is a year; an hour lets a renamed exam get a new preview
      headers: { "Cache-Control": "public, max-age=3600, s-maxage=3600" },
    }
  );
}
