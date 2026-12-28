/**
 * Authentic restaurant photography gallery — kept strictly separated from
 * food menu product cards (`src/data/menu.js`).
 */
export const GALLERY_CATEGORIES = [
  { id: "all", label: "All" },
  { id: "interior", label: "Interior" },
  { id: "seating", label: "Seating" },
  { id: "art-bar", label: "Art & Bar" },
  { id: "branding", label: "Branding" },
];

export const RESTAURANT_GALLERY = [
  {
    id: "gal-dining-room",
    src: "/images/restaurant/dining-room-mural.webp",
    original: "/images/originals/interior/dining-room-mural-original.jpg",
    title: "Main Dining Room",
    category: "interior",
    categoryLabel: "Restaurant Interior",
    caption:
      "Warm dining tables set with traditional Uzbek patterned placemats, ceramic wall plates, and our hand-painted mural.",
    aspect: "4/3",
    fit: "cover",
  },
  {
    id: "gal-seating-area",
    src: "/images/restaurant/seating-area.webp",
    original: "/images/originals/interior/seating-area-original.jpg",
    title: "Dining Tables & Seating",
    category: "seating",
    categoryLabel: "Seating Areas",
    caption:
      "Comfortable booth and table seating framed by wood-slat accents, decorative suzani-inspired plates, and warm chandeliers.",
    aspect: "4/3",
    fit: "cover",
  },
  {
    id: "gal-coffee-mural",
    src: "/images/restaurant/coffee-bar-mural.webp",
    original: "/images/originals/interior/coffee-bar-mural-original.jpg",
    title: "Coffee Bar & Heritage Mural",
    category: "art-bar",
    categoryLabel: "Interior Detail",
    caption:
      "Espresso counter beneath a custom turquoise dome and minaret mural inspired by historic Tashkent & Samarkand.",
    aspect: "4/3",
    fit: "cover",
  },
  {
    id: "gal-window-patio",
    src: "/images/restaurant/window-table-patio.webp",
    original: "/images/originals/interior/window-table-patio-original.jpg",
    title: "Window Table & Patio View",
    category: "seating",
    categoryLabel: "Seating & Daylight",
    caption:
      "Sunlit wood window table set with speckled stoneware plates, Tashkent Grill House placemats, terracotta accents, and views to the outdoor patio.",
    aspect: "4/3",
    fit: "cover",
  },
  {
    id: "gal-official-sign",
    src: "/images/brand/tashkent-logo.png",
    original: "/images/originals/tashkent-logo-transparent-original.png",
    title: "Tashkent Grill House Logo",
    category: "branding",
    categoryLabel: "Restaurant Branding",
    caption:
      "Official transparent logo and emblem of Tashkent Grill House in Naperville, IL.",
    aspect: "1909/431",
    fit: "contain",
  },
];
