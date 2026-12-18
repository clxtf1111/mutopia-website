const hostname = typeof window === "undefined" ? "" : window.location.hostname;

// Mutopia's custom domain is the team's review site. Prototype routes use
// sample-only data and remain hidden on the production pages.dev hostname.
export const isPreviewEnvironment =
  import.meta.env.DEV
  || hostname === "mutopia.ca"
  || (hostname.endsWith(".mutopia-pet.pages.dev") && hostname !== "mutopia-pet.pages.dev");
