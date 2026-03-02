export const defaultGetValue = (obj: unknown, key: string): unknown => {
  if (!obj || !key) return undefined;

  return key.split(".").reduce<unknown>((acc, part) => {
    if (acc && typeof acc === "object" && part in acc) {
      return (acc as Record<string, unknown>)[part];
    }
    return undefined;
  }, obj);
};

export const flattenObjectValues = (value: unknown): string => {
  if (Array.isArray(value)) {
    return value.map((item) => flattenObjectValues(item)).join(" ");
  }
  if (value && typeof value === "object") {
    return Object.values(value as Record<string, unknown>)
      .map((item) => flattenObjectValues(item))
      .join(" ");
  }
  if (value === null || value === undefined) {
    return "";
  }
  return String(value);
};
