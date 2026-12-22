import * as React from "react"
import { cn } from "cn"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-10 w-full min-w-0 rounded-lg border border-input bg-transparent px-3 text-base transition-colors placeholder:text-muted-foreground hover:border-foreground focus-visible:border-foreground disabled:pointer-events-none md:text-sm",
        className
      )}
      {...props}
    />
  )
}

export { Input }
