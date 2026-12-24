"use client";

import { Dialog } from "@/components/app/primitives";

interface Props {
  readonly open: boolean;
  readonly title: string;
  readonly description: string;
  readonly confirmLabel: string;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}

/** Yıkıcı eylemlerin onayı: arşivleme ve silme buradan geçer. */
export function ConfirmDialog({ open, title, description, confirmLabel, onConfirm, onCancel }: Props) {
  if (!open) return null;
  return (
    <Dialog
      center
      title={title}
      width={400}
      onClose={onCancel}
      foot={
        <>
          <button type="button" className="btn btn-plain" onClick={onCancel}>Vazgeç</button>
          <button type="button" className="btn btn-danger btn-quiet" onClick={onConfirm}>{confirmLabel}</button>
        </>
      }
    >
      <p className="m-0 text-[14.5px] leading-[1.6]">{description}</p>
    </Dialog>
  );
}
