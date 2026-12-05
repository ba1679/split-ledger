let pointerInteraction = false;
let pointerFocus: HTMLElement | SVGElement | undefined;
const higherContrast = '(forced-colors: active), (prefers-contrast: more)';

function clearPointerFocus() {
  pointerFocus?.removeAttribute('data-pointer-focus');
  pointerFocus = undefined;
}

function markPointerFocus(element: HTMLElement | SVGElement) {
  clearPointerFocus();
  if (matchMedia(higherContrast).matches) return;

  pointerFocus = element;
  element.setAttribute('data-pointer-focus', '');
}

export function trackFocusInteractions() {
  matchMedia(higherContrast).addEventListener('change', (event) => {
    if (event.matches) clearPointerFocus();
  });
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (!event.isTrusted) return;
      pointerInteraction = true;
      const select = event.target instanceof Element ? event.target.closest('select') : null;
      if (select) markPointerFocus(select);
    },
    true,
  );
  document.addEventListener('keydown', reset, true);
  window.addEventListener('blur', () => {
    pointerInteraction = false;
    // A native picker can take window focus while leaving the select focused in the document.
    if (!(pointerFocus instanceof HTMLSelectElement && pointerFocus === document.activeElement))
      clearPointerFocus();
  });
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
  if (pointerInteraction && element.matches('button, a[href], select, summary, [role="button"]'))
    markPointerFocus(element);
  element.focus({ preventScroll: true });
}
