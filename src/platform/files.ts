// Invoke file sharing directly in the tap handler; fall back to a local download.
export async function shareSetlist(text: string): Promise<void> {
  const file = new File([text], 'setlist.json', { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] }) && navigator.share) {
    await navigator.share({ files: [file] }); return;
  }
  const url = URL.createObjectURL(file);
  try {
    const link = document.createElement('a'); link.href = url; link.download = file.name; link.click();
  } finally { setTimeout(() => URL.revokeObjectURL(url), 60000); }
}
