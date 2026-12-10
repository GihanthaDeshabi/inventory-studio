import React from "react";

const Icon = ({ children, size = 16 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

export const IconRefresh = () => (
  <Icon>
    <path d="M21 12a9 9 0 1 1-2.64-6.36" />
    <path d="M21 3v6h-6" />
  </Icon>
);
export const IconSearch = () => (
  <Icon>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </Icon>
);
export const IconEdit = () => (
  <Icon size={14}>
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
  </Icon>
);
export const IconTrash = () => (
  <Icon size={14}>
    <path d="M3 6h18" />
    <path d="M8 6V4h8v2" />
    <path d="M19 6l-1 14H6L5 6" />
  </Icon>
);
export const IconPlus = ({ size = 15 }) => (
  <Icon size={size}>
    <path d="M12 5v14M5 12h14" />
  </Icon>
);
export const IconMinus = ({ size = 15 }) => (
  <Icon size={size}>
    <path d="M5 12h14" />
  </Icon>
);
export const IconCheck = () => (
  <Icon size={15}>
    <path d="M20 6 9 17l-5-5" />
  </Icon>
);
export const IconAlert = ({ size = 15 }) => (
  <Icon size={size}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 8v4M12 16h.01" />
  </Icon>
);
export const IconBox = ({ size = 22 }) => (
  <Icon size={size}>
    <path d="M21 8 12 3 3 8v8l9 5 9-5Z" />
    <path d="m3 8 9 5 9-5M12 13v8" />
  </Icon>
);
export const IconLayers = () => (
  <Icon size={18}>
    <path d="m12 3 9 5-9 5-9-5Z" />
    <path d="m3 13 9 5 9-5" />
  </Icon>
);
export const IconCoins = () => (
  <Icon size={18}>
    <ellipse cx="9" cy="7" rx="6" ry="3" />
    <path d="M3 7v5c0 1.66 2.69 3 6 3s6-1.34 6-3V7" />
    <path d="M15 11.5c3.31 0 6 1.34 6 3s-2.69 3-6 3c-1.4 0-2.7-.24-3.72-.65" />
  </Icon>
);
export const IconDownload = () => (
  <Icon>
    <path d="M12 4v11" />
    <path d="m7 10 5 5 5-5" />
    <path d="M5 20h14" />
  </Icon>
);
export const IconUpload = () => (
  <Icon>
    <path d="M12 16V5" />
    <path d="m7 10 5-5 5 5" />
    <path d="M5 20h14" />
  </Icon>
);
export const IconArrows = () => (
  <Icon size={14}>
    <path d="M7 4v16M3 8l4-4 4 4" />
    <path d="M17 20V4M21 16l-4 4-4-4" />
  </Icon>
);
export const IconClose = () => (
  <Icon>
    <path d="M18 6 6 18M6 6l12 12" />
  </Icon>
);

export const BrandMark = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="bm-g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#f1dfb4" />
        <stop offset="1" stopColor="#a68a52" />
      </linearGradient>
    </defs>
    <path d="M12 2.5 20.5 7.25v9.5L12 21.5 3.5 16.75v-9.5Z" stroke="url(#bm-g)" strokeWidth="1.7" strokeLinejoin="round" />
    <path d="m3.5 7.25 8.5 4.75 8.5-4.75M12 12v9.5" stroke="url(#bm-g)" strokeWidth="1.7" strokeLinejoin="round" />
  </svg>
);
