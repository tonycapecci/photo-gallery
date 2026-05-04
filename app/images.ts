import { readdir } from "node:fs/promises";
import path from "node:path";
import { type GalleryImage } from "./gallery";

const imageExtensions = new Set([
  ".avif",
  ".gif",
  ".jpeg",
  ".jpg",
  ".png",
  ".webp",
]);

export async function getImages(): Promise<GalleryImage[]> {
  const imagesDirectory = path.join(process.cwd(), "public", "images");
  const entries = await readdir(imagesDirectory, { withFileTypes: true });

  return entries
    .filter((entry) => {
      if (!entry.isFile()) return false;
      return imageExtensions.has(path.extname(entry.name).toLowerCase());
    })
    .sort((a, b) =>
      a.name.localeCompare(b.name, undefined, {
        numeric: true,
        sensitivity: "base",
      })
    )
    .map((entry) => {
      const name = path.parse(entry.name).name;

      return {
        src: `/images/${encodeURIComponent(entry.name)}`,
        alt: name.replaceAll(/[-_]+/g, " "),
      };
    });
}
