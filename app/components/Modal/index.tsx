import classNames from 'classnames';

import { X } from 'lucide-react';

import type { MouseEventHandler, ReactNode } from 'react';

import './modal.scss';

interface ModalProps {
  children?: ReactNode;
  nonCloseable?: boolean;
  onClose?: MouseEventHandler;
  className?: string;
}

const Modal = ({
  children,
  nonCloseable,
  onClose,
  className,
}: ModalProps) => {
  const props: { onClick?: MouseEventHandler } = {};
  let closeButton = null;

  if (!nonCloseable) {
    props.onClick = onClose;
    closeButton = (
      <button type="button" className="modal__close" aria-label="Close" {...props}>
        <X />
      </button>
    );
  }

  return (
    <div className={classNames('modal', className)}>
      <div className="modal__overlay" {...props} />
      <div className="modal__content">
        {closeButton}
        {children}
      </div>
    </div>
  );
};

export default Modal;
