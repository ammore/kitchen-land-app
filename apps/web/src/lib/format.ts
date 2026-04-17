/**
 * Reflow a blob of recipe instructions so that numbered or bulleted steps
 * render on their own lines with visible spacing.
 *
 * Handles inputs like:
 *   "1. Preheat oven to 400. 2. Mix dry ingredients. 3. Bake for 20 min."
 * → "1. Preheat oven to 400.\n\n2. Mix dry ingredients.\n\n3. Bake for 20 min."
 *
 * Also handles "Step 1:", bullets (•, –), and preserves paragraph breaks
 * already in the source.
 */
export function formatInstructions(raw: string | null | undefined): string {
  if (!raw) return '';

  let text = raw.replace(/\r\n/g, '\n').trim();

  // Insert a line break before numbered steps ("1.", "12.") when they appear
  // mid-line. Requires the period-space to avoid matching decimals like "1.5 cups".
  text = text.replace(/\s+(\d{1,2}\.\s)/g, '\n$1');

  // Same for "Step 1:" / "Step 1." patterns
  text = text.replace(/\s+(Step\s+\d{1,2}[:.])/gi, '\n$1');

  // Same for common bullets
  text = text.replace(/\s+([•●▪–—-]\s)/g, '\n$1');

  // Collapse 3+ newlines to 2
  text = text.replace(/\n{3,}/g, '\n\n');

  // Add a blank line between numbered steps if not already present
  text = text.replace(/\n(\d{1,2}\.\s)/g, '\n\n$1');
  text = text.replace(/\n(Step\s+\d{1,2}[:.])/gi, '\n\n$1');

  // Tidy edges
  text = text.replace(/\n{3,}/g, '\n\n').trim();

  return text;
}
