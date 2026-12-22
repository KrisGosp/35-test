import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kitchen Widgets",
    short_name: "Kitchen",
    description: "Малки помощници за работата в кухнята",
    lang: "bg",
    start_url: "/",
    display: "standalone",
    background_color: "#f3f6f5",
    theme_color: "#0f766e",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
