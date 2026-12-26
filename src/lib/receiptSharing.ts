/** Call with a prepared PDF directly from a click to preserve phone share activation. */
export function shareReceiptFile(file: File, title: string): Promise<"shared" | "unsupported"> {
  const data: ShareData = { files: [file], title };
  if (!navigator.share || !navigator.canShare?.({ files: [file] })) return Promise.resolve("unsupported");
  return navigator.share(data).then(() => "shared");
}