import Gallery from "./gallery";
import { getImages } from "./images";

export const dynamic = "force-dynamic";

export default async function Home() {
  const images = await getImages();

  return (
    <main>
      <Gallery images={images} />
    </main>
  );
}
