// Estimate origin-wide storage without requesting persistence or sending data.
export async function storageEstimate(): Promise<number | null> {
  try {
    const value = (await navigator.storage?.estimate())?.usage;
    return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
  } catch { return null; }
}
