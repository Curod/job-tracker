import { useEffect, useRef, type ReactNode } from "react";

type DialogProps = { open: boolean; title: string; onClose: () => void; children: ReactNode };

/**
 * A modal built on the native <dialog> element: the browser handles focus trapping,
 * the Escape key and the backdrop, which are easy to get wrong by hand.
 */
export function Dialog({ open, title, onClose, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal?.();
    if (!open && dialog.open) dialog.close?.();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="dialog-title"
      className="m-auto w-full max-w-lg rounded-lg border border-line bg-white p-0 text-ink shadow-xl backdrop:bg-ink/40"
    >
      {open && (
        <div className="space-y-4 p-6">
          <div className="flex items-start justify-between gap-4">
            <h2 id="dialog-title" className="text-lg font-semibold">
              {title}
            </h2>
            <button type="button" onClick={onClose} className="text-muted hover:text-ink" aria-label="Close">
              ✕
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
