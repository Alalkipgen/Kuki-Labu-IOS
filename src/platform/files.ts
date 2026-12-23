// Invoke file sharing directly in the tap handler; fall back to a local download.
export const canShareFile = (file: File): boolean => !!navigator.share && !!navigator.canShare?.({ files: [file] });

export const shareFile = (text: string, name: string, type = 'application/json'): Promise<boolean> => shareOrDownload(new File([text], name, { type }));

export async function shareOrDownload(file: File): Promise<boolean> {
  if (canShareFile(file)) {
    try { await navigator.share({ files: [file] }); }
    catch (error) { if (error instanceof DOMException && error.name === 'AbortError') return false; throw error; }
    return true;
  }
  const url = URL.createObjectURL(file);
  try {
    const link = document.createElement('a'); link.href = url; link.download = file.name; link.click();
  } finally { setTimeout(() => URL.revokeObjectURL(url), 60000); }
  return true;
}

export const shareSetlist = async (text: string): Promise<void> => { await shareFile(text, 'setlist.json'); };
export const readFileText = (file: File): Promise<string> => file.text();
