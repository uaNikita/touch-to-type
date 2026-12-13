import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import classNames from 'classnames';

import { X } from 'lucide-react';

import type { MouseEventHandler, ReactNode } from 'react';

import './modal.scss';

interface ModalProps {
  children?: ReactNode;
  nonCloseable?: boolean;
  onClose?: MouseEventHandler;
  className?: string;
  // what a screen reader calls it. a modal that confirms a destructive thing is the common case,
  // so the default says which kind of box this is rather than leaving it an unlabelled group
  label?: string;
  // the X in the corner. a dialog whose own button already says how to leave can do without it,
  // and still closes on Escape and on a click outside
  closeButton?: boolean;
}

const Modal = ({
  children,
  nonCloseable,
  onClose,
  className,
  label,
  closeButton: withCloseButton = true,
}: ModalProps) => {
  const { t } = useTranslation();
  const props: { onClick?: MouseEventHandler } = {};
  let closeButton = null;

  if (!nonCloseable) {
    props.onClick = onClose;
  }

  if (!nonCloseable && withCloseButton) {
    closeButton = (
      <button
        type="button"
        className="icon-button modal__close"
        aria-label={t('form.close')}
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
        aria-label={label ?? t('form.confirm')}
        tabIndex={-1}
      >
        {closeButton}
        {children}
      </div>
    </div>
  );
};

export default Modal;
