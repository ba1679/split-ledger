type ExpenseEntryDevice = 'mobile' | 'desktop';

type ScenarioInfo = {
  tags: readonly string[];
  title: string;
};

export function expenseEntryDevice({ tags, title }: ScenarioInfo): ExpenseEntryDevice | undefined {
  if (!tags.includes('@P011')) return undefined;

  // The shared feature's scenario outlines put the device first in their rendered titles.
  // The mobile-only feature identifies all its scenarios through the inherited touch tag.
  return tags.includes('@mobile-touch') || title.startsWith('手機') ? 'mobile' : 'desktop';
}

export const expenseEntryViewport = {
  mobile: { width: 390, height: 844 },
  desktop: { width: 1440, height: 900 },
} satisfies Record<ExpenseEntryDevice, { width: number; height: number }>;
