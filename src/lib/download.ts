/** Offer text to the user as a file download. */
export function downloadText(data: string, filename: string, type: string): void {
  const blob = new Blob([data], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const backupName = (ext: 'json' | 'csv') =>
  `reenactors-collection-${new Date().toISOString().split('T')[0]}.${ext}`;
