import Gallery from "./gallery";
import { getImages } from "./images";

export const dynamic = "force-dynamic";

export default async function Home() {
  const images = await getImages();

  return (
    <main className="p-4">
      <Gallery images={images} />
    </main>
  );
}
