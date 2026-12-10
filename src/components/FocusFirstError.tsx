'use client';

import { useEffect } from 'react';

const INVALID = '[aria-invalid="true"]';

/**
 * After a submit that fails, focus goes to the form's first field with an error, on every form in the panel (V-371).
 * Every field marks itself with aria-invalid (components/ui.tsx), so one listener serves all forms: it checks the
 * submitted form once the page's own check has drawn its errors (a task after the submit), and again when the form's
 * Server Action ends (its submit button stops being busy). Focus moves only while it is still in that form or
 * nowhere, so a person who has moved on keeps their place; focus() scrolls only when the field is off screen.
 */
export function FocusFirstError() {
  useEffect(() => {
    let form: HTMLFormElement | null = null;

    const focusFirst = () => {
      if (!form?.isConnected) return;
      const field = form.querySelector<HTMLElement>(INVALID);
      const active = document.activeElement;
      const free = !active || active === document.body || form.contains(active);
      if (field && free && active !== field) field.focus();
    };

    const onSubmit = (e: SubmitEvent) => {
      if (!(e.target instanceof HTMLFormElement)) return;
      form = e.target;
      // A task, not a frame: a background tab runs no frames, and React has drawn the errors by then.
      setTimeout(focusFirst, 0);
    };

    const busyEnded = new MutationObserver((records) => {
      for (const r of records) {
        const el = r.target as HTMLElement;
        if (r.oldValue === 'true' && !el.hasAttribute('aria-busy') && form?.contains(el)) {
          setTimeout(focusFirst, 0);
          return;
        }
      }
    });

    document.addEventListener('submit', onSubmit, true);
    busyEnded.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['aria-busy'], attributeOldValue: true });
    return () => {
      document.removeEventListener('submit', onSubmit, true);
      busyEnded.disconnect();
    };
  }, []);
  return null;
}
