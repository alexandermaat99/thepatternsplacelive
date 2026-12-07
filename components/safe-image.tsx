'use client';

import NextImage, { type ImageProps } from 'next/image';
import { useState } from 'react';

/**
 * next/image with a safety net: if Vercel can't optimize a photo (e.g. the
 * free plan's image limit is used up and it answers 402), show the original
 * file instead of a broken image. Drop-in replacement for `next/image`.
 */
export default function SafeImage({ onError, unoptimized, ...props }: ImageProps) {
  const [useOriginal, setUseOriginal] = useState(false);
  const canFallBack = !unoptimized && typeof props.src === 'string' && /^https?:\/\//.test(props.src);

  return (
    <NextImage
      {...props}
      unoptimized={unoptimized || useOriginal}
      onError={e => {
        if (canFallBack && !useOriginal) {
          setUseOriginal(true);
          return;
        }
        onError?.(e);
      }}
    />
  );
}
