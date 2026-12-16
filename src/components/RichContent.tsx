"use client";

import React, { useMemo } from "react";
import katex from "katex";

interface RichContentProps {
  html?: string | null;
  className?: string;
  inline?: boolean;
}

const MATH_REGEX =
  /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?!\s)([^$\n]+?)(?<!\s)\$)/g;

function renderMathInHtml(input: string): string {
  if (!input) return "";
  // Skip KaTeX pass if no math delimiters or if already pre-rendered by KaTeX
  if (
    input.includes("katex-html") ||
    (!input.includes("$") && !input.includes("\\(") && !input.includes("\\["))
  ) {
    return input;
  }

  // Split around HTML tags so we don't touch attributes or <svg> blocks
  const parts = input.split(/(<svg[\s\S]*?<\/svg>|<[^>]+>)/gi);
  return parts
    .map((part) => {
      if (!part || part.startsWith("<")) return part;
      return part.replace(MATH_REGEX, (match) => {
        let tex = "";
        let displayMode = false;
        if (match.startsWith("$$") && match.endsWith("$$")) {
          tex = match.slice(2, -2);
          displayMode = true;
        } else if (match.startsWith("\\[") && match.endsWith("\\]")) {
          tex = match.slice(2, -2);
          displayMode = true;
        } else if (match.startsWith("\\(") && match.endsWith("\\)")) {
          tex = match.slice(2, -2);
          displayMode = false;
        } else if (match.startsWith("$") && match.endsWith("$")) {
          tex = match.slice(1, -1);
          displayMode = false;
        }
        try {
          return katex.renderToString(tex, {
            displayMode,
            throwOnError: false,
            strict: false,
          });
        } catch {
          return match;
        }
      });
    })
    .join("");
}

export const RichContent = React.memo(function RichContent({
  html,
  className = "",
  inline = false,
}: RichContentProps) {
  const rendered = useMemo(() => renderMathInHtml(html || ""), [html]);
  if (!rendered) return null;

  if (inline) {
    return (
      <span
        className={`rich-content ${className}`}
        dangerouslySetInnerHTML={{ __html: rendered }}
      />
    );
  }

  return (
    <div
      className={`rich-content ${className}`}
      dangerouslySetInnerHTML={{ __html: rendered }}
    />
  );
});
