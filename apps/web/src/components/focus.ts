let interaction: 'pointer' | 'keyboard' | undefined;
let pointerFocus: HTMLElement | SVGElement | undefined;
const higherContrast = '(forced-colors: active), (prefers-contrast: more)';

function clearPointerFocus() {
  pointerFocus?.removeAttribute('data-pointer-focus');
  pointerFocus = undefined;
}

function markPointerFocus(element: HTMLElement | SVGElement) {
  clearPointerFocus();
  pointerFocus = element;
  element.setAttribute('data-pointer-focus', '');
}

export function trackFocusInteractions() {
  // A contrast preference change ends the current pointer focus styling state.
  matchMedia(higherContrast).addEventListener('change', clearPointerFocus);
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (!event.isTrusted) return;
      interaction = 'pointer';
      const select = event.target instanceof Element ? event.target.closest('select') : null;
      if (select) markPointerFocus(select);
    },
    true,
  );
  document.addEventListener('keydown', reset, true);
  window.addEventListener('blur', () => {
    interaction = undefined;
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
    interaction = 'keyboard';
    clearPointerFocus();
  }
}

export function focusAfterInteraction(element: HTMLElement | SVGElement | null | undefined) {
  if (!element) return;

  // WebKit can inherit a visible outline across showModal() or scripted focus from a text field.
  if (
    interaction === 'pointer' &&
    element.matches('button, a[href], select, summary, [role="button"]')
  )
    markPointerFocus(element);
  element.focus({ preventScroll: true });
}

// On a fresh OAuth redirect, browsers may match :focus-visible before any input.
// Keep the heading focused for navigation and reuse the high-contrast exception.
export function focusPageHeading(heading: HTMLHeadingElement | null) {
  if (!heading) return;
  if (interaction !== 'keyboard') markPointerFocus(heading);
  heading.focus({ preventScroll: true });
}
