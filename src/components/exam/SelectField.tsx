"use client";

import React from "react";
import type { Part2Field } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RichContent } from "../RichContent";
import { formatSelectOption } from "./exam-ui";

interface SelectFieldProps {
  field: Part2Field;
  label: string;
  value: string;
  placeholder: string;
  disabled: boolean;
  className?: string;
  onChange: (fieldId: string, val: string) => void;
}

export function SelectField({
  field,
  label,
  value,
  placeholder,
  disabled,
  className,
  onChange,
}: SelectFieldProps) {
  return (
    <Select disabled={disabled} value={value} onValueChange={(val) => onChange(field.id, val)}>
      <SelectTrigger
        aria-label={label}
        className={cn("min-w-[150px] data-[size=default]:h-10 disabled:opacity-100", className)}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent position="popper">
        {field.options?.map(
          (opt, i) =>
            opt && (
              <SelectItem key={opt} value={opt}>
                {field.optionsHtml ? (
                  <RichContent html={field.optionsHtml[i]} inline />
                ) : (
                  formatSelectOption(opt)
                )}
              </SelectItem>
            )
        )}
      </SelectContent>
    </Select>
  );
}
