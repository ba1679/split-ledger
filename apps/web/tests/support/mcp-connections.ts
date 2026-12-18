import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { callbackParameters, testCallback } from '../../../api/tests/support/mcp.js';

export function connectionDevice(file: string) {
  if (!file.includes('/mcp-connections/')) return undefined;

  return process.env.MCP_TEST_DESKTOP === '1' ? 'desktop' : 'mobile';
}

export async function captureConsentCallback(page: Page) {
  const results: URLSearchParams[] = [];
  // Redirects after an intercepted POST can bypass Playwright's route
  // handler. Record the browser's actual outbound navigation exactly once.
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (request.isNavigationRequest() && url.origin + url.pathname === testCallback) {
      results.push(callbackParameters(request.url()));
    }
  });
  await page.route(
    (url) => url.origin + url.pathname === testCallback,
    async (route) => {
      await route.fulfill({ status: 200, contentType: 'text/plain', body: 'Callback received' });
    },
  );

  return results;
}

/** Forward exactly one matching request and control delivery only after the API responds. */
export async function controlConnectionResponse(
  page: Page,
  path: string,
  method: 'GET' | 'POST' | 'DELETE',
  delivery: Promise<'drop' | 'forward'>,
) {
  const target = new URL(path, page.url());
  let handled = false;
  const intercept = async (route: import('@playwright/test').Route) => {
    if (handled || route.request().method() !== method) return route.fallback();
    // Removing the last route before delivery can resume the intercepted request.
    handled = true;
    const response = await route.fetch({ maxRedirects: 0 });
    try {
      if ((await delivery) === 'drop') await route.abort('failed');
      else await route.fulfill({ response });
    } finally {
      await page.unroute(target.href, intercept);
      await response.dispose();
    }
  };
  await page.route(target.href, intercept);
}

export async function checkConnectionFocus(
  control: import('@playwright/test').Locator,
  keyboard: boolean,
) {
  await expect(control).toBeFocused();
  await expect(control).toBeInViewport({ ratio: 1 });
  await expect(control).toHaveCSS('outline-style', keyboard ? 'solid' : 'none');
  if (!keyboard) await expect(control).toHaveCSS('box-shadow', 'none');
  await expect
    .poll(() =>
      control.evaluate((el, needsRing) => {
        const style = getComputedStyle(el);
        if (
          needsRing &&
          (!el.matches(':focus-visible') ||
            parseFloat(style.outlineWidth) < 1 ||
            style.outlineColor === 'rgba(0, 0, 0, 0)')
        )
          return false;
        const { left, right, top, bottom } = el.getBoundingClientRect();
        const inset = Math.min(10, (right - left) / 4, (bottom - top) / 4);

        return [left + inset, (left + right) / 2, right - inset].every((x) =>
          [top + inset, (top + bottom) / 2, bottom - inset].every((y) =>
            el.contains(document.elementFromPoint(x, y)),
          ),
        );
      }, keyboard),
    )
    .toBe(true);
}
