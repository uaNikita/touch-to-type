import { useEffect, useRef } from 'react';
import classNames from 'classnames';

import { X } from 'lucide-react';

import type { MouseEventHandler, ReactNode } from 'react';

import './modal.scss';

interface ModalProps {
  children?: ReactNode;
  nonCloseable?: boolean;
  onClose?: MouseEventHandler;
  className?: string;
  // what a screen reader calls it. the one caller confirms a destructive thing, so the default
  // says which kind of box this is rather than leaving it announced as an unlabelled group
  label?: string;
}

const Modal = ({
  children,
  nonCloseable,
  onClose,
  className,
  label = 'Confirm',
}: ModalProps) => {
  const props: { onClick?: MouseEventHandler } = {};
  let closeButton = null;

  if (!nonCloseable) {
    props.onClick = onClose;
    closeButton = (
      <button
        type="button"
        className="icon-button modal__close"
        aria-label="Close"
        {...props}
      >
        <X />
      </button>
    );
  }

  const content = useRef<HTMLDivElement>(null);

  // the focus goes in and comes back out. without this it stays on whatever opened the modal,
  // so Tab walks the page *behind* the overlay — every header link and both settings forms are
  // still in the order — and a screen reader goes on describing the button the visitor pressed
  // while a confirmation they cannot perceive is on screen
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;

    content.current?.focus();

    return () => opener?.focus?.();
  }, []);

  // Escape is the only way out a keyboard has that is not hunting for the X, and a modal
  // confirming something irreversible is exactly where that matters. a click outside already
  // closes it through the overlay, so this is the same offer by keyboard
  useEffect(() => {
    if (nonCloseable || !onClose) {
      return undefined;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose(e as unknown as Parameters<MouseEventHandler>[0]);
      }
    };

    document.addEventListener('keydown', onKeyDown);

    return () => document.removeEventListener('keydown', onKeyDown);
  }, [nonCloseable, onClose]);

  return (
    <div className={classNames('modal', className)}>
      <div className="modal__overlay" {...props} />
      {/* `aria-modal` is what tells a screen reader the rest of the document is not there for
          now — the markup behind it stays in the dom, so nothing else says so */}
      <div
        className="modal__content"
        ref={content}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
      >
        {closeButton}
        {children}
      </div>
    </div>
  );
};

export default Modal;
