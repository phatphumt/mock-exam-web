"use client"

import * as React from "react"
import { m } from "motion/react"
import { cn } from "cn"
import { Progress as ProgressPrimitive } from "radix-ui"
import { GROW_SPRING } from "@/lib/springs"

function Progress({
  className,
  value,
  ...props
}: React.ComponentProps<typeof ProgressPrimitive.Root>) {
  return (
    <ProgressPrimitive.Root
      data-slot="progress"
      className={cn(
        "relative flex h-1 w-full items-center overflow-x-hidden bg-border",
        className
      )}
      {...props}
    >
      <ProgressPrimitive.Indicator
        data-slot="progress-indicator"
        asChild
      >
        <m.div
          className="size-full flex-1 origin-left bg-foreground"
          initial={false}
          animate={{ scaleX: (value || 0) / 100 }}
          transition={GROW_SPRING}
        />
      </ProgressPrimitive.Indicator>
    </ProgressPrimitive.Root>
  )
}

export { Progress }
