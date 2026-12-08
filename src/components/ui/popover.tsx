"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { Dialog as DialogPrimitive, Popover as PopoverPrimitive } from "radix-ui"
import { BOTTOM_SHEET, SheetGrabber } from "@/components/ui/bottom-sheet"
import { useIsMobile } from "@/hooks/use-mobile"

/*
 * On phones (< 768px) a Popover opens as a bottom sheet: the same Root/Trigger/Content API is
 * backed by a Radix Dialog instead, so callers never need to branch. Give PopoverContent a
 * `title`; it heads the sheet (and is the dialog's accessible name). Desktop ignores it.
 */
const SheetMode = React.createContext(false)

function Popover({
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Root>) {
  const mobile = useIsMobile()
  return (
    <SheetMode.Provider value={mobile}>
      {mobile ? <DialogPrimitive.Root data-slot="popover" {...props} /> : <PopoverPrimitive.Root data-slot="popover" {...props} />}
    </SheetMode.Provider>
  )
}

function PopoverTrigger({
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Trigger>) {
  if (React.useContext(SheetMode)) return <DialogPrimitive.Trigger data-slot="popover-trigger" {...props} />
  return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />
}

function PopoverContent({
  className,
  align = "center",
  sideOffset = 4,
  title = "Options",
  children,
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Content> & { title?: string }) {
  if (React.useContext(SheetMode)) {
    const { onOpenAutoFocus, onCloseAutoFocus, onEscapeKeyDown, onPointerDownOutside, onInteractOutside } = props
    return (
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          data-slot="popover-content"
          aria-describedby={undefined}
          onOpenAutoFocus={onOpenAutoFocus}
          onCloseAutoFocus={onCloseAutoFocus}
          onEscapeKeyDown={onEscapeKeyDown}
          onPointerDownOutside={onPointerDownOutside}
          onInteractOutside={onInteractOutside}
          className={cn("fixed z-50 flex flex-col border bg-popover px-4 pt-3 text-popover-foreground shadow-lg outline-none data-[state=closed]:animate-out data-[state=open]:animate-in", BOTTOM_SHEET)}
        >
          <SheetGrabber />
          <DialogPrimitive.Title className="px-1 pb-3 text-lg font-semibold">{title}</DialogPrimitive.Title>
          <div className={cn("mx-auto", className)}>{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    )
  }
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        data-slot="popover-content"
        align={align}
        sideOffset={sideOffset}
        className={cn(
          "z-50 w-72 origin-(--radix-popover-content-transform-origin) rounded-md border bg-popover p-4 text-popover-foreground shadow-md outline-hidden data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
          className
        )}
        {...props}
      >
        {children}
      </PopoverPrimitive.Content>
    </PopoverPrimitive.Portal>
  )
}

function PopoverAnchor({
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Anchor>) {
  return <PopoverPrimitive.Anchor data-slot="popover-anchor" {...props} />
}

function PopoverHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="popover-header"
      className={cn("flex flex-col gap-1 text-sm", className)}
      {...props}
    />
  )
}

function PopoverTitle({ className, ...props }: React.ComponentProps<"h2">) {
  return (
    <div
      data-slot="popover-title"
      className={cn("font-medium", className)}
      {...props}
    />
  )
}

function PopoverDescription({
  className,
  ...props
}: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="popover-description"
      className={cn("text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Popover,
  PopoverTrigger,
  PopoverContent,
  PopoverAnchor,
  PopoverHeader,
  PopoverTitle,
  PopoverDescription,
}
