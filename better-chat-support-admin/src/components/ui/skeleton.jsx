import * as React from "react";
import { cn } from "@/lib/utils";

const Skeleton = React.forwardRef(function Skeleton({ className, ...props }, ref) {
  return (
    <div
      data-slot="skeleton"
      className={cn(
        "animate-pulse rounded-md bg-[#e6e9f0] dark:bg-white/10",
        className
      )}
      ref={ref} {...props}
    />
  );
});

export { Skeleton };
