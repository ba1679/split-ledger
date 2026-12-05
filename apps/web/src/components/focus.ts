let pointerInteraction = false;
let pointerFocus: HTMLElement | SVGElement | undefined;

function clearPointerFocus() {
  pointerFocus?.removeAttribute('data-pointer-focus');
  pointerFocus = undefined;
}

export function trackFocusInteractions() {
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (event.isTrusted) pointerInteraction = true;
    },
    true,
  );
  document.addEventListener('keydown', reset, true);
  window.addEventListener('blur', reset);
  document.addEventListener(
    'click',
    (event) => {
      if (event.detail === 0) reset();
    },
    true,
  );
  document.addEventListener(
    'focusin',
    (event) => {
      if (event.target !== pointerFocus) clearPointerFocus();
    },
    true,
  );

  function reset() {
    pointerInteraction = false;
    clearPointerFocus();
  }
}

export function focusAfterInteraction(element: HTMLElement | SVGElement | null | undefined) {
  if (!element) return;

  // WebKit can inherit a visible outline across showModal() or scripted focus from a text field.
  if (
    pointerInteraction &&
    element.matches('button, a[href], select, summary, [role="button"]') &&
    !matchMedia('(forced-colors: active), (prefers-contrast: more)').matches
  ) {
    clearPointerFocus();
    pointerFocus = element;
    element.setAttribute('data-pointer-focus', '');
  }
  element.focus({ preventScroll: true });
}
