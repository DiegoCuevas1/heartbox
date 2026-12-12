import Dialog from "./Dialog";

export default function ConfirmDialog({
  title,
  message,
  confirm,
  busy,
  onClose,
  onConfirm,
}: {
  title: string;
  message: string;
  confirm: string;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog title={title} busy={busy} onClose={onClose}>
      <p className="break-words text-muted">{message}</p>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <button className="hb-secondary" disabled={busy} onClick={onClose}>
          Cancel
        </button>
        <button
          className="rounded-xl bg-rose-700 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
          disabled={busy}
          onClick={onConfirm}
        >
          {busy ? "Please wait…" : confirm}
        </button>
      </div>
    </Dialog>
  );
}
