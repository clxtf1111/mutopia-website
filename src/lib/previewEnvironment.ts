const hostname = typeof window === "undefined" ? "" : window.location.hostname;

// Keep prototype routes out of the production domain while making them visible
// on Cloudflare Pages branch previews for product and design review.
export const isPreviewEnvironment =
  import.meta.env.DEV
  || (hostname.endsWith(".mutopia-pet.pages.dev") && hostname !== "mutopia-pet.pages.dev");
