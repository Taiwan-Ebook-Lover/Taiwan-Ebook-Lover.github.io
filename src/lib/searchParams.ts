type SearchParams = Record<string, unknown>;

/**
 * The router's default format writes values as JSON, which turns an ISBN into a number.
 * These two keep every value a string and write a list as a repeated parameter.
 */
export const parseSearch = (search: string): SearchParams => {
  const params = new URLSearchParams(search);
  return Object.fromEntries(
    [...new Set(params.keys())].map((key) => {
      const values = params.getAll(key);
      return [key, values.length > 1 ? values : values[0]];
    }),
  );
};

export const stringifySearch = (search: SearchParams): string => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) {
    for (const item of [value].flat()) {
      if (item !== undefined && item !== null) params.append(key, String(item));
    }
  }
  const text = params.toString();
  return text && `?${text}`;
};
