import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Vora",
    short_name: "Vora",
    description: "Daily voice notes and tasks on a living map.",
    display: "standalone",
    start_url: "/",
    background_color: "#020307",
    theme_color: "#020307",
    icons: [
      {
        src: "/vora-icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
