import React from 'react';
import { Modal } from './Modal';
import { Button } from './Button';

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmText: string;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
  isLoading?: boolean;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen, title, description, confirmText, onCancel, onConfirm, isLoading = false
}) => (
  <Modal isOpen={isOpen} onClose={onCancel} title={title} maxWidth="sm">
    <div className="space-y-6">
      <p className="text-sm leading-6 text-slate-600">{description}</p>
      <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isLoading}>İptal</Button>
        <Button type="button" variant="primary" onClick={() => void onConfirm()} isLoading={isLoading} disabled={isLoading}>{confirmText}</Button>
      </div>
    </div>
  </Modal>
);
