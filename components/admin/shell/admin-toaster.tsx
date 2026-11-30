"use client";
import { Toaster } from "sonner";

export function AdminToaster() {
  return (
    <Toaster
      position="bottom-right"
      toastOptions={{ classNames: { toast: "rounded-lg! border-border! shadow-lg!", description: "text-muted-foreground!" } }}
    />
  );
}
