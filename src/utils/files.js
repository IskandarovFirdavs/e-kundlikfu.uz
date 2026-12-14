// Signed file links (photos, PDFs, QR pictures) expire after 1 hour.
// Objects older than this are loaded again before their links are used.
export const LINK_SAFE_AGE_MS = 50 * 60 * 1000;

export function isStale(loadedAt) {
  return !loadedAt || Date.now() - loadedAt > LINK_SAFE_AGE_MS;
}

// Opens a link in a new tab. `getFreshUrl` may load the object again first.
// The tab is opened at once (before any await), so pop-up blockers allow it.
export async function openInNewTab(getFreshUrl) {
  const tab = window.open("", "_blank");
  try {
    const url = await getFreshUrl();
    if (!url) {
      tab?.close();
      return false;
    }
    if (tab) {
      tab.opener = null;
      tab.location.href = url;
    } else {
      window.location.href = url;
    }
    return true;
  } catch (error) {
    tab?.close();
    throw error;
  }
}

// Downloads a file as a blob (the "download" attribute does not work for links on another domain).
export async function downloadFile(url, fileName) {
  try {
    const response = await fetch(url, { credentials: "omit" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    return true;
  } catch {
    // Fallback: the browser opens the PDF and the user can save it from there.
    window.open(url, "_blank", "noopener");
    return false;
  }
}

export function finalReportFileName(report) {
  const student = report?.student;
  const name = [student?.last_name, student?.first_name].filter(Boolean).join("_") || "student";
  return `yakuniy_hisobot_${name}_${report?.id ?? ""}.pdf`.replace(/\s+/g, "_");
}
