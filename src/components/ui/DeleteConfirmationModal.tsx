import { DangerModal } from './DangerModal';

export interface DeleteConfirmationModalProps {
  open?: boolean;
  isOpen?: boolean;
  title: string;
  description?: React.ReactNode;
  onConfirm: () => void;
  onCancel?: () => void;
  onClose?: () => void;
  isLoading?: boolean;
}

export function DeleteConfirmationModal({
  open,
  isOpen,
  title,
  description = 'This action cannot be undone.',
  onConfirm,
  onCancel,
  onClose,
  isLoading = false,
}: DeleteConfirmationModalProps) {
  return (
    <DangerModal
      open={open}
      isOpen={isOpen}
      title={title}
      description={description}
      onConfirm={onConfirm}
      onCancel={onCancel}
      onClose={onClose}
      isLoading={isLoading}
      confirmLabel="Delete"
      loadingLabel="Deleting…"
      cancelLabel="Cancel"
    />
  );
}
