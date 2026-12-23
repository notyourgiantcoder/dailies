/** Puts a file in the person's downloads. */
export function saveFile(file: Blob, name: string) {
  const url = URL.createObjectURL(file);
  // Some systems refuse these characters in file names.
  const link = Object.assign(document.createElement("a"), {
    href: url,
    download: name.replace(/[\\/:*?"<>|]/g, " ").trim(),
  });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
