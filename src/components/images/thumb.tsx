import { imageUrl, type SharedImage } from "@/lib/use-images";

export function Thumb({ image }: { image: SharedImage }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- the stored thumbnail is already small
    <img
      src={imageUrl(image.id, "thumb")}
      alt={image.name}
      loading="lazy"
      className="aspect-square w-full bg-background object-cover"
    />
  );
}
