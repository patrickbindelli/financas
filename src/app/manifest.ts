import type { MetadataRoute } from "next";

/**
 * Makes the app installable as "Finanças". It opens on quick-add, and the
 * proxy sends a signed-out Partner through sign-in first. No service worker:
 * the app works online only.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Finanças",
    short_name: "Finanças",
    description: "As finanças do casal, sem planilha.",
    lang: "pt-BR",
    start_url: "/adicionar",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff", // --background
    theme_color: "#ffffff",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
