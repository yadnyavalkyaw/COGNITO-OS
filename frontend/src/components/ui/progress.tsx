"use client";

import * as React from "react";
import * as ProgressPrimitive from "@radix-ui/react-progress";
import { cn } from "@/lib/utils";

interface ProgressProps extends React.ComponentPropsWithoutRef<typeof ProgressPrimitive.Root> {
  indicatorClassName?: string;
  variant?: "default" | "success" | "warning" | "danger";
  animated?: boolean;
  showValue?: boolean;
}

const Progress = React.forwardRef<
  React.ElementRef<typeof ProgressPrimitive.Root>,
  ProgressProps
>(({ className, value, indicatorClassName, variant = "default", animated = true, showValue = false, ...props }, ref) => {
  const variantClasses = {
    default: "bg-primary",
    success: "bg-mastery-high",
    warning: "bg-mastery-medium",
    danger: "bg-mastery-low",
  };

  // Auto-select variant based on value if default
  const autoVariant = variant === "default" && value !== undefined
    ? value >= 70 ? "success" : value >= 40 ? "warning" : "danger"
    : variant;

  return (
    <div className="relative">
      <ProgressPrimitive.Root
        ref={ref}
        className={cn(
          "relative h-4 w-full overflow-hidden rounded-full bg-muted/30",
          className
        )}
        {...props}
      >
        <ProgressPrimitive.Indicator
          className={cn(
            "h-full w-full flex-1 rounded-full",
            animated && "transition-all duration-700 ease-out",
            indicatorClassName || variantClasses[autoVariant]
          )}
          style={{ transform: `translateX(-${100 - (value || 0)}%)` }}
        />
      </ProgressPrimitive.Root>
      {showValue && (
        <span className="absolute right-0 -top-6 text-xs text-muted-foreground">
          {value?.toFixed(0)}%
        </span>
      )}
    </div>
  );
});
Progress.displayName = ProgressPrimitive.Root.displayName;

export { Progress };
