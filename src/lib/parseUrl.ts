/**
 * Reads an address, or gives `null` when it is not one. `URL.parse` does the same, but Chrome 111,
 * Safari 16.4 and other supported browsers do not have it.
 */
export const parseUrl = (address: string): URL | null => {
  try {
    return new URL(address);
  } catch {
    return null;
  }
};
