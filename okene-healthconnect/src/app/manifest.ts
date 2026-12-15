import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Okene Health Connect (OHC) — Student Project",
    short_name: "OHC",
    description:
      "Offline-capable Primary Healthcare Management and Service Delivery System for Okene LGA, Kogi State.",
    start_url: "/",
    display: "standalone",
    background_color: "#FFF5F9",
    theme_color: "#D83B79",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/images/logo-mark.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icon",
        sizes: "32x32",
        type: "image/png",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
