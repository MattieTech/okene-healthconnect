import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Okene HealthConnect — Primary Healthcare Service Delivery System",
    short_name: "Okene PHC",
    description:
      "Offline-capable Primary Healthcare Management and Service Delivery System for Okene LGA, Kogi State.",
    start_url: "/",
    display: "standalone",
    background_color: "#FFF3F7",
    theme_color: "#B11E5D",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/images/logo-mark.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
