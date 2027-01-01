/**
 * Loads the home page from scratch. Next.js keeps visited pages mounted, so a
 * client-side refresh would leave the previous user's input in them.
 */
export function reloadAtHome(): void {
  window.location.replace("/");
}
