import * as React from "react"
import * as PopoverPrimitive from "@radix-ui/react-popover"

import { cn } from "@/lib/utils"

function Popover({
  ...props
}) {
  return <PopoverPrimitive.Root data-slot="popover" {...props} />;
}

const PopoverTrigger = React.forwardRef(function PopoverTrigger({
  ...props
}, ref) {
  return <PopoverPrimitive.Trigger data-slot="popover-trigger" ref={ref} {...props} />;
});

/**
 * `z-1000` rather than shadcn's stock `z-50`: the app header is sticky and
 * this content is portaled to <body>, so the two are compared at the root.
 * A dropdown that flips upward near the top of the page would be painted
 * under the header at z-50 if the header's own z-index is ever raised.
 */
const PopoverContent = React.forwardRef(function PopoverContent({
  className,
  align = "center",
  sideOffset = 4,
  ...props
}, ref) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        data-slot="popover-content"
        align={align}
        sideOffset={sideOffset}
        className={cn(
          "z-1000 w-72 origin-(--radix-popover-content-transform-origin) rounded-md border bg-popover p-4 text-popover-foreground shadow-md outline-hidden data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
          className
        )}
        ref={ref} {...props} />
    </PopoverPrimitive.Portal>
  );
});

const PopoverAnchor = React.forwardRef(function PopoverAnchor({
  ...props
}, ref) {
  return <PopoverPrimitive.Anchor data-slot="popover-anchor" ref={ref} {...props} />;
});

const PopoverHeader = React.forwardRef(function PopoverHeader({
  className,
  ...props
}, ref) {
  return (
    <div
      data-slot="popover-header"
      className={cn("flex flex-col gap-1 text-sm", className)}
      ref={ref} {...props} />
  );
});

const PopoverTitle = React.forwardRef(function PopoverTitle({
  className,
  ...props
}, ref) {
  return (
    <div
      data-slot="popover-title"
      className={cn("font-medium", className)}
      ref={ref} {...props} />
  );
});

const PopoverDescription = React.forwardRef(function PopoverDescription({
  className,
  ...props
}, ref) {
  return (
    <p
      data-slot="popover-description"
      className={cn("text-muted-foreground", className)}
      ref={ref} {...props} />
  );
});

export {
  Popover,
  PopoverTrigger,
  PopoverContent,
  PopoverAnchor,
  PopoverHeader,
  PopoverTitle,
  PopoverDescription,
}
