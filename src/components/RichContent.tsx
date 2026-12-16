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

function normalizeBareMath(input: string): string {
  // Convert bare subscript/superscript tokens like X_11, a_{12}, A^-1 outside HTML tags & existing math
  return input.replace(
    /(^|[\s(])([A-Za-z](?:_\{?[A-Za-z0-9,]+\}?|\^\{?-?[A-Za-z0-9,]+\}?)+)(?=[\s)=,;:.]|$)/g,
    "$1$$$2$$"
  );
}

function renderMathInHtml(input: string): string {
  if (!input) return "";
  // Skip KaTeX pass if already pre-rendered by KaTeX
  if (input.includes("katex-html")) {
    return input;
  }

  // Split around HTML tags so we don't touch attributes or <svg> blocks
  const parts = input.split(/(<svg[\s\S]*?<\/svg>|<[^>]+>)/gi);
  return parts
    .map((part) => {
      if (!part || part.startsWith("<")) return part;
      const withMath =
        !part.includes("$") && !part.includes("\\(") && !part.includes("\\[")
          ? normalizeBareMath(part)
          : part;
      if (
        !withMath.includes("$") &&
        !withMath.includes("\\(") &&
        !withMath.includes("\\[")
      ) {
        return withMath;
      }
      return withMath.replace(MATH_REGEX, (match) => {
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
