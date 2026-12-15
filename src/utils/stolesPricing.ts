import { supabase } from './supabase/client';
import {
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
export const PRODUCT_IMAGES_BUCKET = 'product-images';

function parseJsonArray(val: any): string[] {
  if (Array.isArray(val)) return val;
  if (typeof val === 'string') {
    try {
      const p = JSON.parse(val);
      if (Array.isArray(p)) return p;
    } catch {}
  }
  return [];
}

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

  const variants: StoleVariant[] =
    Array.isArray(raw.variants) && raw.variants.length > 0
      ? raw.variants.map((v) => ({
          id: v.id,
          fabricId: v.fabricId,
          fabricName: mergedFabrics[v.fabricId]?.name || v.fabricName,
          size: v.size,
          layer: v.layer ?? null,
          finish: v.finish,
          price: Number(v.price) || 0,
          inStock: v.inStock !== undefined ? Boolean(v.inStock) : true,
          images: Array.isArray(v.images) ? v.images : [],
        }))
      : DEFAULT_STOLES_VARIANTS.map((v) => ({ ...v }));

  return {
    fabrics: mergedFabrics,
    variants,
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

/**
 * Fetch Stoles fabrics & variants directly from Supabase tables `stole_fabrics` and `stole_variants`
 */
export async function fetchStolesCatalog(): Promise<StolesCatalogConfig> {
  const localCatalog = getLocalStolesCatalog();

  try {
    const [fabricsRes, variantsRes] = await Promise.all([
      supabase.from('stole_fabrics').select('*').order('sort_order', { ascending: true }),
      supabase.from('stole_variants').select('*').order('sort_order', { ascending: true }),
    ]);

    if (
      !fabricsRes.error &&
      !variantsRes.error &&
      fabricsRes.data &&
      fabricsRes.data.length > 0 &&
      variantsRes.data &&
      variantsRes.data.length > 0
    ) {
      const fabricsMap: Record<string, StoleFabricInfo> = { ...DEFAULT_STOLES_FABRICS };
      fabricsRes.data.forEach((row: any) => {
        const fId = row.id as StoleFabricId;
        fabricsMap[fId] = {
          id: fId,
          name: row.name,
          tagline: row.tagline || '',
          description: row.description || '',
          badge: row.badge || '',
          images: parseJsonArray(row.images),
          features: parseJsonArray(row.features),
        };
      });

      const variantsList: StoleVariant[] = variantsRes.data.map((row: any) => {
        const fId = row.fabric_id as StoleFabricId;
        return {
          id: row.id,
          fabricId: fId,
          fabricName: fabricsMap[fId]?.name || row.fabric_name,
          size: row.size,
          layer: row.layer || null,
          finish: row.finish,
          price: Number(row.price) || 0,
          inStock: row.in_stock !== undefined ? Boolean(row.in_stock) : true,
          images: parseJsonArray(row.images),
        };
      });

      const liveCatalog = mergeStolesCatalog({
        fabrics: fabricsMap as Record<StoleFabricId, StoleFabricInfo>,
        variants: variantsList,
        lastUpdated: new Date().toISOString(),
      });

      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(STOLES_STORAGE_KEY, JSON.stringify(liveCatalog));
        } catch {}
      }

      return liveCatalog;
    }
  } catch (err) {
    console.warn('Supabase stoles tables fetch failed, using local cache:', err);
  }

  return localCatalog;
}

/**
 * Save all Stole Fabrics and Stole Variants directly to Supabase `stole_fabrics` and `stole_variants`
 */
export async function saveStolesCatalog(
  catalog: StolesCatalogConfig
): Promise<{ success: boolean; error?: string }> {
  const nowIso = new Date().toISOString();
  const payloadCatalog: StolesCatalogConfig = {
    ...catalog,
    lastUpdated: nowIso,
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

  try {
    const fabricOrder: StoleFabricId[] = ['heavy', 'satin', 'velvet'];
    const fabricRows = fabricOrder.map((fId, idx) => {
      const f = payloadCatalog.fabrics[fId];
      return {
        id: f.id,
        name: f.name.trim(),
        tagline: f.tagline.trim(),
        description: f.description.trim(),
        badge: f.badge.trim(),
        images: f.images,
        features: f.features,
        sort_order: idx + 1,
        updated_at: nowIso,
      };
    });

    const { error: fabricsError } = await supabase
      .from('stole_fabrics')
      .upsert(fabricRows, { onConflict: 'id' });

    if (fabricsError) {
      return { success: false, error: fabricsError.message };
    }

    const variantRows = payloadCatalog.variants.map((v, idx) => ({
      id: v.id,
      fabric_id: v.fabricId,
      fabric_name: payloadCatalog.fabrics[v.fabricId]?.name || v.fabricName,
      size: v.size.trim(),
      layer: v.layer,
      finish: v.finish.trim(),
      price: Number(v.price) || 0,
      in_stock: Boolean(v.inStock),
      images: v.images || [],
      sort_order: idx + 1,
      updated_at: nowIso,
    }));

    const { error: variantsError } = await supabase
      .from('stole_variants')
      .upsert(variantRows, { onConflict: 'id' });

    if (variantsError) {
      return { success: false, error: variantsError.message };
    }

    const { data: existingRows } = await supabase.from('stole_variants').select('id');
    if (existingRows && Array.isArray(existingRows)) {
      const keepIds = new Set(variantRows.map((r) => r.id));
      const toDelete = existingRows.map((r: any) => r.id).filter((id: string) => !keepIds.has(id));
      if (toDelete.length > 0) {
        await supabase.from('stole_variants').delete().in('id', toDelete);
      }
    }

    return { success: true };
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
    .channel('stoles_tables_realtime')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'stole_fabrics' },
      () => {
        fetchStolesCatalog().then(onUpdate);
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'stole_variants' },
      () => {
        fetchStolesCatalog().then(onUpdate);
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
