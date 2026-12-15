import { supabase } from './supabase/client';
import {
  DEFAULT_STOLES_CATALOG,
  DEFAULT_STOLES_FABRICS,
  DEFAULT_STOLES_VARIANTS,
  StoleFabricId,
  StoleFabricInfo,
  StolesCatalogConfig,
  StoleVariant,
} from '@/data/stolesData';

export const STOLES_UPDATED_EVENT = 'sashcraft_stoles_updated';
export const STOLES_CHANNEL_NAME = 'sashcraft_stoles_sync';
const STOLES_STORAGE_KEY = 'sashcraft_stoles_catalog';
export const STOLES_DB_SLUG = 'stoles-config';
export const PRODUCT_IMAGES_BUCKET = 'product-images';

/**
 * Compress an image File to a JPEG Blob for fast web loading
 */
async function compressImageToBlob(file: File): Promise<Blob> {
  if (typeof window === 'undefined') return file;
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new window.Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_DIM = 1400;
        let { width, height } = img;
        if (width > MAX_DIM || height > MAX_DIM) {
          if (width > height) {
            height = Math.round((height * MAX_DIM) / width);
            width = MAX_DIM;
          } else {
            width = Math.round((width * MAX_DIM) / height);
            height = MAX_DIM;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => resolve(blob || file),
          'image/jpeg',
          0.86
        );
      };
      img.onerror = () => resolve(file);
      img.src = e.target?.result as string;
    };
    reader.onerror = () => resolve(file);
    reader.readAsDataURL(file);
  });
}

/**
 * Upload an image file to Supabase Storage bucket `product-images` and return its public URL
 */
export async function uploadStoleImageToStorage(
  file: File,
  folder: string
): Promise<{ url?: string; error?: string }> {
  try {
    const blob = await compressImageToBlob(file);
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/\.[^.]+$/, '');
    const filePath = `stoles/${folder}/${Date.now()}-${safeName || 'image'}.jpg`;

    const { error: uploadError } = await supabase.storage
      .from(PRODUCT_IMAGES_BUCKET)
      .upload(filePath, blob, {
        contentType: 'image/jpeg',
        cacheControl: '3600',
        upsert: true,
      });

    if (uploadError) {
      return { error: uploadError.message };
    }

    const { data: publicData } = supabase.storage
      .from(PRODUCT_IMAGES_BUCKET)
      .getPublicUrl(filePath);

    if (!publicData?.publicUrl) {
      return { error: 'Uploaded to storage, but failed to resolve public URL.' };
    }

    return { url: publicData.publicUrl };
  } catch (err: any) {
    return { error: err?.message || 'Storage upload failed' };
  }
}

/**
 * Delete an image from Supabase Storage if it belongs to our `product-images` bucket
 */
export async function deleteStoleImageFromStorage(publicUrl: string): Promise<void> {
  try {
    const marker = `/storage/v1/object/public/${PRODUCT_IMAGES_BUCKET}/`;
    const idx = publicUrl.indexOf(marker);
    if (idx === -1) return;
    const objectPath = decodeURIComponent(publicUrl.slice(idx + marker.length));
    if (objectPath) {
      await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove([objectPath]);
    }
  } catch {
    // non-fatal cleanup
  }
}

/**
 * Merge partial or persisted StolesCatalogConfig safely onto defaults
 */
export function mergeStolesCatalog(
  raw?: Partial<StolesCatalogConfig> | null
): StolesCatalogConfig {
  if (!raw || typeof raw !== 'object') {
    return {
      fabrics: { ...DEFAULT_STOLES_FABRICS },
      variants: DEFAULT_STOLES_VARIANTS.map((v) => ({ ...v })),
    };
  }

  const mergedFabrics: Record<StoleFabricId, StoleFabricInfo> = {
    heavy: {
      ...DEFAULT_STOLES_FABRICS.heavy,
      ...(raw.fabrics?.heavy || {}),
      images:
        Array.isArray(raw.fabrics?.heavy?.images) && raw.fabrics.heavy.images.length > 0
          ? raw.fabrics.heavy.images
          : DEFAULT_STOLES_FABRICS.heavy.images,
    },
    satin: {
      ...DEFAULT_STOLES_FABRICS.satin,
      ...(raw.fabrics?.satin || {}),
      images:
        Array.isArray(raw.fabrics?.satin?.images) && raw.fabrics.satin.images.length > 0
          ? raw.fabrics.satin.images
          : DEFAULT_STOLES_FABRICS.satin.images,
    },
    velvet: {
      ...DEFAULT_STOLES_FABRICS.velvet,
      ...(raw.fabrics?.velvet || {}),
      images:
        Array.isArray(raw.fabrics?.velvet?.images) && raw.fabrics.velvet.images.length > 0
          ? raw.fabrics.velvet.images
          : DEFAULT_STOLES_FABRICS.velvet.images,
    },
  };

  const incomingVariantsMap = new Map<string, StoleVariant>();
  if (Array.isArray(raw.variants)) {
    raw.variants.forEach((v) => {
      if (v && v.id) incomingVariantsMap.set(v.id, v);
    });
  }

  const mergedVariants: StoleVariant[] = DEFAULT_STOLES_VARIANTS.map((defVar) => {
    const override = incomingVariantsMap.get(defVar.id);
    if (!override) return { ...defVar };
    return {
      ...defVar,
      price:
        typeof override.price === 'number' && override.price > 0
          ? override.price
          : defVar.price,
      inStock: override.inStock !== undefined ? Boolean(override.inStock) : defVar.inStock,
      images: Array.isArray(override.images) && override.images.length > 0
        ? override.images
        : defVar.images,
    };
  });

  // Also include any custom variants added by admin that aren't in defaults
  if (Array.isArray(raw.variants)) {
    raw.variants.forEach((v) => {
      if (v && v.id && !DEFAULT_STOLES_VARIANTS.some((d) => d.id === v.id)) {
        mergedVariants.push(v);
      }
    });
  }

  return {
    fabrics: mergedFabrics,
    variants: mergedVariants,
    lastUpdated: raw.lastUpdated || new Date().toISOString(),
  };
}

export function getLocalStolesCatalog(): StolesCatalogConfig {
  if (typeof window === 'undefined') {
    return mergeStolesCatalog(null);
  }
  try {
    const raw = localStorage.getItem(STOLES_STORAGE_KEY);
    if (!raw) return mergeStolesCatalog(null);
    return mergeStolesCatalog(JSON.parse(raw));
  } catch (err) {
    console.warn('Could not read cached stoles catalog:', err);
    return mergeStolesCatalog(null);
  }
}

function extractCatalogFromRow(row: any): StolesCatalogConfig | null {
  if (!row) return null;
  const candidate = row.config || row.with_lace_images || row.images;
  if (!candidate) return null;

  try {
    const parsed = typeof candidate === 'string' ? JSON.parse(candidate) : candidate;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && parsed.fabrics && parsed.variants) {
      return mergeStolesCatalog(parsed);
    }
    if (Array.isArray(parsed) && parsed[0] && parsed[0].fabrics && parsed[0].variants) {
      return mergeStolesCatalog(parsed[0]);
    }
  } catch {
    // ignore parse error
  }
  return null;
}

export async function fetchStolesCatalog(): Promise<StolesCatalogConfig> {
  const localCatalog = getLocalStolesCatalog();

  try {
    const { data, error } = await supabase
      .from('sash_products')
      .select('*')
      .or(`slug.eq.${STOLES_DB_SLUG},id.eq.${STOLES_DB_SLUG}`)
      .maybeSingle();

    if (!error && data) {
      const parsed = extractCatalogFromRow(data);
      if (parsed) {
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem(STOLES_STORAGE_KEY, JSON.stringify(parsed));
          } catch {}
        }
        return parsed;
      }
    }
  } catch (err) {
    console.warn('Supabase stoles fetch failed, using local cache:', err);
  }

  return localCatalog;
}

export async function saveStolesCatalog(
  catalog: StolesCatalogConfig
): Promise<{ success: boolean; error?: string }> {
  const payloadCatalog: StolesCatalogConfig = {
    ...catalog,
    lastUpdated: new Date().toISOString(),
  };

  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(
        new CustomEvent(STOLES_UPDATED_EVENT, { detail: payloadCatalog })
      );
      if ('BroadcastChannel' in window) {
        const bc = new BroadcastChannel(STOLES_CHANNEL_NAME);
        bc.postMessage(payloadCatalog);
        bc.close();
      }
    } catch (e) {
      console.warn('Failed to emit stoles broadcast event:', e);
    }

    try {
      localStorage.setItem(STOLES_STORAGE_KEY, JSON.stringify(payloadCatalog));
    } catch (quotaErr) {
      console.warn('LocalStorage quota limit reached for stoles catalog:', quotaErr);
    }
  }

  // Persist to Supabase sash_products table
  try {
    const prices = payloadCatalog.variants.map((v) => v.price).filter((p) => p > 0);
    const minPrice = prices.length > 0 ? Math.min(...prices) : 249;
    const maxPrice = prices.length > 0 ? Math.max(...prices) : 799;

    const baseRow: Record<string, any> = {
      id: STOLES_DB_SLUG,
      slug: STOLES_DB_SLUG,
      title: 'Ceremonial Stoles Configurator',
      category: 'Stoles',
      tagline: 'Heavy Fabric, Satin & Velvet Stoles',
      in_stock: true,
      without_lace_actual: minPrice,
      without_lace_discounted: minPrice,
      with_lace_actual: maxPrice,
      with_lace_discounted: maxPrice,
      config: payloadCatalog,
      with_lace_images: [payloadCatalog],
      updated_at: new Date().toISOString(),
    };

    let currentRow = { ...baseRow };
    let lastError: string | null = null;

    for (let attempt = 0; attempt < 4; attempt++) {
      const { error: upsertError } = await supabase
        .from('sash_products')
        .upsert(currentRow, { onConflict: 'slug' });

      if (!upsertError) {
        return { success: true };
      }

      const match = upsertError.message.match(/Could not find the '([^']+)' column/i);
      if (match && match[1]) {
        delete currentRow[match[1]];
        lastError = upsertError.message;
        continue;
      }

      lastError = upsertError.message;
      break;
    }

    return { success: false, error: lastError || 'Failed to save stoles catalog to Supabase' };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Database connection error' };
  }
}

export function subscribeToStolesCatalog(
  onUpdate: (catalog: StolesCatalogConfig) => void
): () => void {
  if (typeof window === 'undefined') return () => {};

  const handleCustomEvent = (e: Event) => {
    const detail = (e as CustomEvent).detail;
    if (detail && detail.fabrics && detail.variants) {
      onUpdate(mergeStolesCatalog(detail));
    }
  };
  window.addEventListener(STOLES_UPDATED_EVENT, handleCustomEvent);

  let bc: BroadcastChannel | null = null;
  if ('BroadcastChannel' in window) {
    bc = new BroadcastChannel(STOLES_CHANNEL_NAME);
    bc.onmessage = (event) => {
      if (event.data && event.data.fabrics && event.data.variants) {
        onUpdate(mergeStolesCatalog(event.data));
      }
    };
  }

  const handleStorageEvent = (e: StorageEvent) => {
    if (e.key === STOLES_STORAGE_KEY && e.newValue) {
      try {
        onUpdate(mergeStolesCatalog(JSON.parse(e.newValue)));
      } catch {}
    }
  };
  window.addEventListener('storage', handleStorageEvent);

  const channel = supabase
    .channel('stoles_catalog_realtime')
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'sash_products',
        filter: `slug=eq.${STOLES_DB_SLUG}`,
      },
      (payload) => {
        const parsed = extractCatalogFromRow(payload.new);
        if (parsed) onUpdate(parsed);
      }
    )
    .subscribe();

  return () => {
    window.removeEventListener(STOLES_UPDATED_EVENT, handleCustomEvent);
    window.removeEventListener('storage', handleStorageEvent);
    if (bc) bc.close();
    supabase.removeChannel(channel);
  };
}
