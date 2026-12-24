/**
 * Copies text, never falling back on the browser's own "Copy this" box. The desktop app copies
 * for the page itself; a browser tries its clipboard, then the older way, which still works
 * where the clipboard is refused, like after a long upload when the click counts as stale.
 * Says whether it worked.
 */
export async function copyText(text: string): Promise<boolean> {
  if (window.dailiesDesktop) {
    window.dailiesDesktop.copyText(text);
    return true;
  }
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.readOnly = true;
    area.style.cssText = "position:fixed;top:0;left:0;opacity:0;pointer-events:none";
    document.body.append(area);
    area.select();
    const isCopied = document.execCommand("copy");
    area.remove();
    return isCopied;
  }
}
