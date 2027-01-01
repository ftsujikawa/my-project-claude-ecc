/**
 * Loads the home page from scratch, so that nothing the previous user saw or
 * typed stays in the memory of the open page.
 */
export function reloadAtHome(): void {
  window.location.replace("/");
}
