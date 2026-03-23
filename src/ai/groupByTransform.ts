/**
 * Transforms flat rowData into a synthetic parent-child structure for
 * RGGrid flat tree mode, grouped by a given field.
 */
export function applyGroupBy<T extends Record<string, unknown>>(
  data: T[],
  groupByField: string,
): Record<string, unknown>[] {
  const groups = new Map<string, T[]>();

  for (const row of data) {
    const key = String(row[groupByField] ?? "(blank)");
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(row);
  }

  const result: Record<string, unknown>[] = [];

  groups.forEach((rows, groupValue) => {
    const parentId = `__group__${groupByField}::${groupValue}`;

    result.push({
      __id: parentId,
      __parentId: undefined,
      __isGroupHeader: true,
      __groupCount: rows.length,
      [groupByField]: groupValue,
    });

    rows.forEach((row, indexInGroup) => {
      const rawId = (row as { id?: unknown }).id;
      const stableChildKey =
        rawId !== undefined && rawId !== null
          ? String(rawId)
          : `${groupValue}::${indexInGroup}`;

      result.push({
        ...row,
        __id: `__row__${stableChildKey}`,
        __parentId: parentId,
        __isGroupHeader: false,
      });
    });
  });

  return result;
}
