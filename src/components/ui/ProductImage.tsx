"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { PRODUCT_PLACEHOLDER_IMAGE, isSafeProductImageUrl } from "@/lib/services/storage-service";

interface ProductImageProps {
  src?: string | null;
  alt: string;
  sizes: string;
  className?: string;
}

function resolveInitialSrc(src?: string | null): string {
  const trimmed = src?.trim() || "";
  if (!trimmed || !isSafeProductImageUrl(trimmed)) {
    return PRODUCT_PLACEHOLDER_IMAGE;
  }
  return trimmed;
}

function shouldBypassOptimizer(url: string): boolean {
  return (
    url.endsWith(".svg") ||
    url.startsWith("http://127.0.0.1:") ||
    url.startsWith("http://localhost:")
  );
}

export function ProductImage({ src, alt, sizes, className }: ProductImageProps) {
  const [imgSrc, setImgSrc] = useState<string>(() => resolveInitialSrc(src));

  useEffect(() => {
    setImgSrc(resolveInitialSrc(src));
  }, [src]);

  return (
    <Image
      src={imgSrc}
      alt={alt}
      fill
      sizes={sizes}
      unoptimized={shouldBypassOptimizer(imgSrc)}
      onError={() => {
        if (imgSrc !== PRODUCT_PLACEHOLDER_IMAGE) {
          setImgSrc(PRODUCT_PLACEHOLDER_IMAGE);
        }
      }}
      className={className}
    />
  );
}
