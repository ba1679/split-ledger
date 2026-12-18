import { expenseEntryViewport } from '../expense-entry-011/device.js';

export function quickExpenseDevice({ tags, title }: { tags: readonly string[]; title: string }) {
  if (!tags.includes('@P013')) return undefined;

  const mobile =
    !title.startsWith('兩張日圓票由兩人均分') && !title.startsWith('美元 12.50 切至日圓');

  return { viewport: expenseEntryViewport[mobile ? 'mobile' : 'desktop'], mobile };
}
