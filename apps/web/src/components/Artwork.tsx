import type { ProductContent } from "@zenith/shared/browser";
import type { ComponentPropsWithRef } from "react";

// The bundled demo supplies these renditions. Other published URLs retain their original source.
function sources(src?: string) {
  if (!src || !/^\/demo-media\/studio-cover-[1-6]\.webp$/.test(src))
    return undefined;
  return [160, 480, 800]
    .map((width) => `${src.slice(0, -5)}-${width}.webp ${width}w`)
    .concat(`${src} 1280w`)
    .join(", ");
}

export function Artwork({
  src,
  sizes,
  alt,
  art,
  style,
  ...props
}: ComponentPropsWithRef<"img"> & {
  alt: string;
  art?: ProductContent["coverArt"];
}) {
  const variants = art?.src === src ? art : undefined;
  return (
    <img
      {...props}
      src={src}
      srcSet={
        sizes
          ? variants?.sources.map((s) => `${s.url} ${s.width}w`).join(", ") ||
            sources(src)
          : undefined
      }
      style={
        variants
          ? {
              ...style,
              objectPosition: `${variants.focalX ?? 50}% ${variants.focalY ?? 50}%`,
            }
          : style
      }
      sizes={sizes}
      alt={alt}
    />
  );
}
