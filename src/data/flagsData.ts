export type FlagFabricId = 'satin' | 'heavy' | 'umbrella';

export interface FlagFabricInfo {
  id: FlagFabricId;
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  badge: string;
  images: string[];
  features: string[];
}

export interface FlagVariant {
  id: string;
  fabricId: FlagFabricId;
  fabricName: string;
  size: string;
  printSide: 'Single Side Print' | 'Double Side Print';
  price: number;
  inStock: boolean;
  images?: string[];
}

export interface FlagsCatalogConfig {
  fabrics: Record<FlagFabricId, FlagFabricInfo>;
  variants: FlagVariant[];
  lastUpdated?: string;
}

export const DEFAULT_FLAGS_FABRICS: Record<FlagFabricId, FlagFabricInfo> = {
  satin: {
    id: 'satin',
    name: 'Satin Fabric Flag',
    shortName: 'Satin Fabric',
    tagline: 'Glossy Indoor & Ceremonial Display',
    description:
      'Ultra-smooth, high-luster satin fabric engineered for vibrant indoor ceremonial flags, stage backdrops, conference table flags, and institutional honors.',
    badge: 'Indoor Gloss',
    images: ['/images/sashes/satin-no-lace-1.jpg', '/hero-sash.jpg'],
    features: [
      'Rich glossy sheen for crisp indoor lighting',
      'High-definition single side sublimation print',
      'Available in 12" × 24" and 24" × 36" profiles',
      'Reinforced stitched edges for clean hanging',
    ],
  },
  heavy: {
    id: 'heavy',
    name: 'Heavy Fabric Flag',
    shortName: 'Heavy Fabric',
    tagline: 'Durable Thick Ceremonial Weave',
    description:
      'High-GSM thick woven fabric built for maximum durability, opaque richness, and both Single Side and Double Side printing across all standard sizes.',
    badge: 'Single & Double Side',
    images: ['/images/sashes/double-layer-with-lace-1.jpg', '/images/sashes/single-layer-no-lace-1.jpg'],
    features: [
      'Thick, opaque heavy-GSM woven textile',
      'Supports both Single Side & Double Side Print',
      'Available in 12"×24", 24"×36", and 36"×60" sizes',
      'Ideal for institutional parades, offices & events',
    ],
  },
  umbrella: {
    id: 'umbrella',
    name: 'Umbrella Fabric Flag',
    shortName: 'Umbrella Fabric',
    tagline: 'Weather-Resistant Outdoor Performance',
    description:
      'Lightweight, water-repellent, wind-friendly umbrella taffeta fabric designed specifically for outdoor poles, rallies, and all-weather promotional displays.',
    badge: 'Outdoor Weatherproof',
    images: ['/images/sashes/single-layer-no-lace-1.jpg', '/hero-sash.jpg'],
    features: [
      'Weather-resistant & quick-drying outdoor weave',
      'Lightweight flutter even in gentle breeze',
      'Vibrant Single Side Print across 3 standard sizes',
      'Tear-resistant hemmed borders for pole mounting',
    ],
  },
};

export const DEFAULT_FLAGS_VARIANTS: FlagVariant[] = [
  // Fabric 1: Satin Fabric Flag
  {
    id: 'satin-12x24-single',
    fabricId: 'satin',
    fabricName: 'Satin Fabric Flag',
    size: '12" x 24"',
    printSide: 'Single Side Print',
    price: 249,
    inStock: true,
  },
  {
    id: 'satin-24x36-single',
    fabricId: 'satin',
    fabricName: 'Satin Fabric Flag',
    size: '24" x 36"',
    printSide: 'Single Side Print',
    price: 399,
    inStock: true,
  },

  // Fabric 2: Heavy Fabric Flag
  {
    id: 'heavy-12x24-single',
    fabricId: 'heavy',
    fabricName: 'Heavy Fabric Flag',
    size: '12" x 24"',
    printSide: 'Single Side Print',
    price: 299,
    inStock: true,
  },
  {
    id: 'heavy-12x24-double',
    fabricId: 'heavy',
    fabricName: 'Heavy Fabric Flag',
    size: '12" x 24"',
    printSide: 'Double Side Print',
    price: 399,
    inStock: true,
  },
  {
    id: 'heavy-24x36-single',
    fabricId: 'heavy',
    fabricName: 'Heavy Fabric Flag',
    size: '24" x 36"',
    printSide: 'Single Side Print',
    price: 399,
    inStock: true,
  },
  {
    id: 'heavy-24x36-double',
    fabricId: 'heavy',
    fabricName: 'Heavy Fabric Flag',
    size: '24" x 36"',
    printSide: 'Double Side Print',
    price: 599,
    inStock: true,
  },
  {
    id: 'heavy-36x60-single',
    fabricId: 'heavy',
    fabricName: 'Heavy Fabric Flag',
    size: '36" x 60"',
    printSide: 'Single Side Print',
    price: 699,
    inStock: true,
  },
  {
    id: 'heavy-36x60-double',
    fabricId: 'heavy',
    fabricName: 'Heavy Fabric Flag',
    size: '36" x 60"',
    printSide: 'Double Side Print',
    price: 799,
    inStock: true,
  },

  // Fabric 3: Umbrella Fabric Flag (Exact List)
  {
    id: 'umbrella-12x24-single',
    fabricId: 'umbrella',
    fabricName: 'Umbrella Fabric Flag',
    size: '12" x 24"',
    printSide: 'Single Side Print',
    price: 299,
    inStock: true,
  },
  {
    id: 'umbrella-24x36-single',
    fabricId: 'umbrella',
    fabricName: 'Umbrella Fabric Flag',
    size: '24" x 36"',
    printSide: 'Single Side Print',
    price: 399,
    inStock: true,
  },
  {
    id: 'umbrella-36x60-single',
    fabricId: 'umbrella',
    fabricName: 'Umbrella Fabric Flag',
    size: '36" x 60"',
    printSide: 'Single Side Print',
    price: 599,
    inStock: true,
  },
];

export const DEFAULT_FLAGS_CATALOG: FlagsCatalogConfig = {
  fabrics: DEFAULT_FLAGS_FABRICS,
  variants: DEFAULT_FLAGS_VARIANTS,
};
