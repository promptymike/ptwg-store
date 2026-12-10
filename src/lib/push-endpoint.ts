/** Only browser push services may receive server-side notification requests.
 * Validate again at send time: authenticated users can write through the Data API. */
export function isAllowedPushEndpoint(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.port || url.username || url.password || url.hash) return false;
    const host = url.hostname;
    return host === "fcm.googleapis.com"
      || host === "updates.push.services.mozilla.com"
      || host === "web.push.apple.com"
      || host.endsWith(".notify.windows.com")
      || host === "notify.windows.com";
  } catch {
    return false;
  }
}
