"use client";

import React from "react";

interface RichContentProps {
  html?: string | null;
  className?: string;
  inline?: boolean;
}

export const RichContent = React.memo(function RichContent({
  html,
  className = "",
  inline = false,
}: RichContentProps) {
  if (!html) return null;

  if (inline) {
    return (
      <span
        className={`rich-content ${className}`}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  return (
    <div
      className={`rich-content ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
});
