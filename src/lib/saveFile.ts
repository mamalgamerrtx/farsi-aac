// Hands a file to the person. It can only be handed over: where it ends up, and whether
// it was kept, is up to them and their device.

/**
 * iPhones and iPads get the share sheet, which has «Save to Files». In an app on the Home
 * Screen a download only opens the file, sometimes with no way back. Elsewhere a download
 * is simpler, and it works in every browser.
 */
export const hasShareSheet = (file: File) => 'standalone' in navigator && !!navigator.canShare?.({ files: [file] })

/** Call it from a tap, with nothing awaited in between: a phone opens the share sheet only then. */
export async function shareFile(file: File): Promise<'given' | 'cancelled' | 'failed'> {
  try {
    // Only the file. With a title, an iPhone saves that too, as a second file.
    await navigator.share({ files: [file] })
    return 'given'
  } catch (error) {
    return (error as DOMException | null)?.name === 'AbortError' ? 'cancelled' : 'failed'
  }
}

export function downloadFile(file: File) {
  const address = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = address
  link.download = file.name
  document.body.append(link)
  link.click()
  link.remove()
  // Some browsers read it only after the person has said where to put it.
  setTimeout(() => URL.revokeObjectURL(address), 10 * 60 * 1000)
}
