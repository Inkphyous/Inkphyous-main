"use client";

import { useId } from "react";

export function inferWearTypeFromStrings({ wearType, subcategory, category, name } = {}) {
  if (wearType === "top" || wearType === "bottom") return wearType;
  const combined = `${subcategory || ""} ${category || ""} ${name || ""}`;
  if (/jort|pant|short|trouser|bottom|track|jogger|cargo|denim|skirt/i.test(combined)) {
    return "bottom";
  }
  return "top";
}

export default function ApparelSkeleton({
  wearType = "top",
  className = "",
  style = {},
  svgStyle = {},
}) {
  const uid = useId().replace(/:/g, "");
  const gradId = `apparel-shine-${uid}`;
  const isBottom = wearType === "bottom";

  // Boxy streetwear jersey/shirt silhouette (200x200)
  const topPath =
    "M 68 24 L 84 24 C 89 34 111 34 116 24 L 132 24 L 182 54 L 166 90 L 146 78 L 146 174 L 54 174 L 54 78 L 34 90 L 18 54 Z";

  // Relaxed streetwear shorts/jorts silhouette (200x200)
  const bottomPath =
    "M 50 30 L 150 30 L 166 154 L 114 156 L 100 98 L 86 156 L 34 154 Z";

  const garmentPath = isBottom ? bottomPath : topPath;

  return (
    <div
      className={`apparel-skeleton ${className}`}
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        userSelect: "none",
        ...style,
      }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 200 200"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{
          width: "72%",
          height: "72%",
          maxWidth: "280px",
          maxHeight: "280px",
          minWidth: "28px",
          minHeight: "28px",
          objectFit: "contain",
          ...svgStyle,
        }}
      >
        <defs>
          <linearGradient id={gradId} x1="-100%" y1="0%" x2="100%" y2="30%">
            <stop offset="0%" stopColor="rgba(160, 160, 160, 0.20)" />
            <stop offset="35%" stopColor="rgba(160, 160, 160, 0.22)" />
            <stop offset="50%" stopColor="rgba(255, 255, 255, 0.72)" />
            <stop offset="65%" stopColor="rgba(160, 160, 160, 0.22)" />
            <stop offset="100%" stopColor="rgba(160, 160, 160, 0.20)" />
            <animateTransform
              attributeName="gradientTransform"
              type="translate"
              from="-1 0"
              to="2 0"
              dur="1.45s"
              repeatCount="indefinite"
            />
          </linearGradient>
        </defs>

        <path
          d={garmentPath}
          fill={`url(#${gradId})`}
          stroke="rgba(130, 130, 130, 0.26)"
          strokeWidth="2"
          strokeLinejoin="round"
        />

        {!isBottom && (
          <path
            d="M 80 25 C 88 39 112 39 120 25"
            stroke="rgba(130, 130, 130, 0.28)"
            strokeWidth="2"
            fill="none"
          />
        )}
        {isBottom && (
          <>
            <line
              x1="48"
              y1="44"
              x2="152"
              y2="44"
              stroke="rgba(130, 130, 130, 0.24)"
              strokeWidth="1.5"
            />
            <line
              x1="100"
              y1="44"
              x2="100"
              y2="82"
              stroke="rgba(130, 130, 130, 0.20)"
              strokeWidth="1.5"
            />
          </>
        )}
      </svg>
    </div>
  );
}
