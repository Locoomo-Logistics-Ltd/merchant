/** Saves a blob as a file. */
export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * Shows a PDF that has to be fetched first. The tab is opened during the
 * click (browsers block `window.open` after an `await`); if even that is
 * blocked the file is downloaded instead.
 */
export async function openPdf(load: () => Promise<{ blob: Blob; filename: string | null }>, fallbackName: string) {
  const tab = window.open("", "_blank");
  if (tab) tab.opener = null;
  try {
    const file = await load();
    if (!tab) {
      saveBlob(file.blob, file.filename ?? fallbackName);
      return;
    }
    const url = URL.createObjectURL(file.blob);
    tab.location.replace(url);
    setTimeout(() => URL.revokeObjectURL(url), 5 * 60_000);
  } catch (error) {
    tab?.close();
    throw error;
  }
}
