"use client";

import { useState, useLayoutEffect, useRef } from "react";
import ApparelSkeleton, { inferWearTypeFromStrings } from "./ApparelSkeleton";

const loadedUrlCache = new Set();

export function markImageUrlLoaded(url) {
  if (url) loadedUrlCache.add(url);
}

export function isImageUrlLoaded(url) {
  return Boolean(url && loadedUrlCache.has(url));
}

export default function ProductImage({
  src,
  alt = "",
  wearType,
  category,
  subcategory,
  name,
  className = "",
  imgClassName = "",
  style = {},
  imgStyle = {},
  skeletonStyle = {},
  skeletonSvgStyle = {},
  loading = "lazy",
  decoding = "async",
  ...imgProps
}) {
  const resolvedWearType = inferWearTypeFromStrings({
    wearType,
    subcategory,
    category,
    name: name || alt,
  });

  const [loaded, setLoaded] = useState(() => isImageUrlLoaded(src));
  const [errored, setErrored] = useState(false);
  const imgRef = useRef(null);

  useLayoutEffect(() => {
    setErrored(false);
    if (!src) {
      setLoaded(false);
      return;
    }
    if (isImageUrlLoaded(src)) {
      setLoaded(true);
      return;
    }
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      loadedUrlCache.add(src);
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [src]);

  const showSkeleton = !src || !loaded || errored;

  return (
    <div
      className={`product-img-wrap ${className}`}
      style={{
        position: "relative",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: "100%",
        height: "100%",
        ...style,
      }}
    >
      {showSkeleton && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1,
            ...skeletonStyle,
          }}
        >
          <ApparelSkeleton wearType={resolvedWearType} svgStyle={skeletonSvgStyle} />
        </div>
      )}

      {src && !errored && (
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          loading={loading}
          decoding={decoding}
          className={imgClassName}
          onLoad={() => {
            if (src) loadedUrlCache.add(src);
            setLoaded(true);
          }}
          onError={() => {
            setErrored(true);
            setLoaded(false);
          }}
          style={{
            opacity: loaded ? 1 : 0,
            transition: "opacity 0.28s ease",
            ...imgStyle,
          }}
          {...imgProps}
        />
      )}
    </div>
  );
}
