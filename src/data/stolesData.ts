export type StoleFabricId = 'heavy' | 'satin' | 'velvet';

export interface StoleFabricInfo {
  id: StoleFabricId;
  name: 'Heavy Fabric' | 'Satin Fabric' | 'Velvet Fabric';
  tagline: string;
  description: string;
  badge: string;
  images: string[];
  features: string[];
}

export interface StoleVariant {
  id: string;
  fabricId: StoleFabricId;
  fabricName: 'Heavy Fabric' | 'Satin Fabric' | 'Velvet Fabric';
  size: string;
  layer: 'Double Layer' | 'Single Layer' | null;
  finish: string;
  price: number;
  inStock: boolean;
  images?: string[];
}

export interface StolesCatalogConfig {
  fabrics: Record<StoleFabricId, StoleFabricInfo>;
  variants: StoleVariant[];
  lastUpdated?: string;
}

export interface StoleCartPayload {
  category: 'Stoles';
  fabric: string;
  size: string;
  layer: string;
  finish: string;
  unitPrice: number;
  quantity: number;
  totalPrice: number;
}

export const DEFAULT_STOLES_FABRICS: Record<StoleFabricId, StoleFabricInfo> = {
  heavy: {
    id: 'heavy',
    name: 'Heavy Fabric',
    tagline: 'Structured Ceremonial Weave',
    description:
      'Richly textured heavy-GSM ceremonial fabric with a crisp, dignified drape—tailored for formal graduations, honor societies, and institutional stoles.',
    badge: 'Structured & Crisp',
    images: [
      '/images/sashes/double-layer-with-lace-1.jpg',
      '/images/sashes/single-layer-no-lace-1.jpg',
    ],
    features: [
      'High-GSM structured ceremonial weave',
      'Available in Single & Double Layer construction',
      'Precision-tailored edges with optional border lace & tassel',
      'Ideal for university convocations & formal honors',
    ],
  },
  satin: {
    id: 'satin',
    name: 'Satin Fabric',
    tagline: 'Lustrous Bridal-Grade Gloss',
    description:
      'Smooth, ultra-glossy double-faced satin with a radiant sheen—lightweight, vibrant, and crafted for graduations, pageants, and milestone ceremonies.',
    badge: 'Best Value',
    images: [
      '/images/sashes/satin-with-lace-1.jpg',
      '/images/sashes/satin-no-lace-1.jpg',
      '/images/sashes/satin-lace-detail.jpg',
    ],
    features: [
      'Ultra-glossy double-faced bridal-grade satin',
      'Lightweight, smooth drape for all-day comfort',
      'Optional scalloped golden border lace & tassel',
      'Vibrant colorfast finish for crisp embroidery & print',
    ],
  },
  velvet: {
    id: 'velvet',
    name: 'Velvet Fabric',
    tagline: 'Royal Deep-Pile Plush',
    description:
      'Opulent deep-pile micro-velvet crafted for VIP honorees, pageants, and prestigious ceremonial regalia with rich tactile luxury.',
    badge: 'Luxury Regalia',
    images: [
      '/images/sashes/velvet-with-lace-1.jpg',
      '/images/sashes/velvet-no-lace-1.jpg',
    ],
    features: [
      'Luxurious deep-pile plush micro-velvet',
      'Commanding royal presence & rich tactile feel',
      'Available in 6" × 76" (Single/Double) & 5" × 72" profiles',
      'Hand-finished golden border lace & tassel options',
    ],
  },
};

export const DEFAULT_STOLES_VARIANTS: StoleVariant[] = [
  // Fabric 1: Heavy Fabric
  {
    id: 'heavy-6x76-double-tassel',
    fabricId: 'heavy',
    fabricName: 'Heavy Fabric',
    size: '6" x 76"',
    layer: 'Double Layer',
    finish: 'With Tassel',
    price: 599,
    inStock: true,
  },
  {
    id: 'heavy-5x76-double-tassel',
    fabricId: 'heavy',
    fabricName: 'Heavy Fabric',
    size: '5" x 76"',
    layer: 'Double Layer',
    finish: 'With Tassel',
    price: 549,
    inStock: true,
  },
  {
    id: 'heavy-6x76-single-lace-tassel',
    fabricId: 'heavy',
    fabricName: 'Heavy Fabric',
    size: '6" x 76"',
    layer: 'Single Layer',
    finish: 'With Border Lace and Tassel',
    price: 549,
    inStock: true,
  },
  {
    id: 'heavy-5x76-single-no-lace-tassel',
    fabricId: 'heavy',
    fabricName: 'Heavy Fabric',
    size: '5" x 76"',
    layer: 'Single Layer',
    finish: 'Without Border Lace and Tassel',
    price: 449,
    inStock: true,
  },

  // Fabric 2: Satin Fabric
  {
    id: 'satin-6x72-lace-tassel',
    fabricId: 'satin',
    fabricName: 'Satin Fabric',
    size: '6" x 72"',
    layer: null,
    finish: 'With Border Lace and Tassel',
    price: 349,
    inStock: true,
  },
  {
    id: 'satin-6x72-no-border-tassel',
    fabricId: 'satin',
    fabricName: 'Satin Fabric',
    size: '6" x 72"',
    layer: null,
    finish: 'Without Border & Tassel',
    price: 249,
    inStock: true,
  },
  {
    id: 'satin-5x72-lace-tassel',
    fabricId: 'satin',
    fabricName: 'Satin Fabric',
    size: '5" x 72"',
    layer: null,
    finish: 'With Border Lace and Tassel',
    price: 299,
    inStock: true,
  },
  {
    id: 'satin-5x72-no-border-tassel',
    fabricId: 'satin',
    fabricName: 'Satin Fabric',
    size: '5" x 72"',
    layer: null,
    finish: 'Without Border & Tassel',
    price: 249,
    inStock: true,
  },

  // Fabric 3: Velvet Fabric
  {
    id: 'velvet-6x76-double-lace-tassel',
    fabricId: 'velvet',
    fabricName: 'Velvet Fabric',
    size: '6" x 76"',
    layer: 'Double Layer',
    finish: 'With Border Lace and Tassel',
    price: 799,
    inStock: true,
  },
  {
    id: 'velvet-6x76-single-lace-tassel',
    fabricId: 'velvet',
    fabricName: 'Velvet Fabric',
    size: '6" x 76"',
    layer: 'Single Layer',
    finish: 'With Border Lace and Tassel',
    price: 699,
    inStock: true,
  },
  {
    id: 'velvet-5x72-lace-tassel',
    fabricId: 'velvet',
    fabricName: 'Velvet Fabric',
    size: '5" x 72"',
    layer: null,
    finish: 'With Border Lace and Tassel',
    price: 699,
    inStock: true,
  },
  {
    id: 'velvet-5x72-no-lace-tassel',
    fabricId: 'velvet',
    fabricName: 'Velvet Fabric',
    size: '5" x 72"',
    layer: null,
    finish: 'Without Border Lace and Tassel',
    price: 599,
    inStock: true,
  },
];

export const DEFAULT_STOLES_CATALOG: StolesCatalogConfig = {
  fabrics: DEFAULT_STOLES_FABRICS,
  variants: DEFAULT_STOLES_VARIANTS,
};
