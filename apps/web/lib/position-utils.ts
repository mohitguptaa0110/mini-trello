/**
 * Calculate a new position for reordering items
 * @param items Array of items with position property
 * @param fromIndex Current index of the item
 * @param toIndex Target index for the item
 * @returns New position value
 */
export function calculateNewPosition<T extends { position: number }>(
  items: T[],
  fromIndex: number,
  toIndex: number
): number {
  // If moving to the beginning
  if (toIndex === 0) {
    return items.length > 0 ? (items[0]?.position || 1000) / 2 : 1000;
  }

  // If moving to the end
  if (toIndex >= items.length) {
    return items.length > 0
      ? (items[items.length - 1]?.position || 0) + 1000
      : 1000;
  }

  // Moving between items
  const beforeItem = items[toIndex - 1];
  const afterItem = items[toIndex];

  const beforePosition = beforeItem?.position || 0;
  const afterPosition = afterItem?.position || beforePosition + 2000;

  return (beforePosition + afterPosition) / 2;
}

/**
 * Generate a new position at the end of a list
 * @param items Array of items with position property
 * @returns New position value
 */
export function generateEndPosition<T extends { position: number }>(
  items: T[]
): number {
  if (items.length === 0) return 1000;

  const lastItem = items[items.length - 1];
  return (lastItem?.position || 0) + 1000;
}

/**
 * Reorder items in an array and calculate new positions
 * @param items Array of items to reorder
 * @param fromIndex Source index
 * @param toIndex Target index
 * @returns Array with reordered items and updated positions
 */
export function reorderItems<T extends { position: number }>(
  items: T[],
  fromIndex: number,
  toIndex: number
): T[] {
  const result = Array.from(items);
  const [removed] = result.splice(fromIndex, 1);

  if (!removed) {
    return result; // Return original if item not found
  }

  result.splice(toIndex, 0, removed);

  // Recalculate positions
  return result.map((item, index) => ({
    ...item,
    position: (index + 1) * 1000,
  }));
}
