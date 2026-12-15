import { supabase } from './supabase/client';
import {
  DEFAULT_FLAGS_FABRICS,
  DEFAULT_FLAGS_VARIANTS,
  FlagFabricId,
  FlagFabricInfo,
  FlagsCatalogConfig,
  FlagVariant,
} from '@/data/flagsData';
import { PRODUCT_IMAGES_BUCKET } from './stolesPricing';

export const FLAGS_UPDATED_EVENT = 'sashcraft_flags_updated';
export const FLAGS_CHANNEL_NAME = 'sashcraft_flags_sync';
const FLAGS_STORAGE_KEY = 'sashcraft_flags_catalog';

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

export function mergeFlagsCatalog(
  raw?: Partial<FlagsCatalogConfig> | null
): FlagsCatalogConfig {
  if (!raw || typeof raw !== 'object') {
    return {
      fabrics: { ...DEFAULT_FLAGS_FABRICS },
      variants: DEFAULT_FLAGS_VARIANTS.map((v) => ({ ...v })),
    };
  }

  const mergedFabrics: Record<FlagFabricId, FlagFabricInfo> = {
    satin: {
      ...DEFAULT_FLAGS_FABRICS.satin,
      ...(raw.fabrics?.satin || {}),
      images:
        Array.isArray(raw.fabrics?.satin?.images) && raw.fabrics.satin.images.length > 0
          ? raw.fabrics.satin.images
          : DEFAULT_FLAGS_FABRICS.satin.images,
    },
    heavy: {
      ...DEFAULT_FLAGS_FABRICS.heavy,
      ...(raw.fabrics?.heavy || {}),
      images:
        Array.isArray(raw.fabrics?.heavy?.images) && raw.fabrics.heavy.images.length > 0
          ? raw.fabrics.heavy.images
          : DEFAULT_FLAGS_FABRICS.heavy.images,
    },
    umbrella: {
      ...DEFAULT_FLAGS_FABRICS.umbrella,
      ...(raw.fabrics?.umbrella || {}),
      images:
        Array.isArray(raw.fabrics?.umbrella?.images) && raw.fabrics.umbrella.images.length > 0
          ? raw.fabrics.umbrella.images
          : DEFAULT_FLAGS_FABRICS.umbrella.images,
    },
  };

  const variants: FlagVariant[] =
    Array.isArray(raw.variants) && raw.variants.length > 0
      ? raw.variants.map((v) => ({
          id: v.id,
          fabricId: v.fabricId,
          fabricName: mergedFabrics[v.fabricId]?.name || v.fabricName,
          size: v.size,
          printSide: v.printSide,
          price: Number(v.price) || 0,
          inStock: v.inStock !== undefined ? Boolean(v.inStock) : true,
          images: Array.isArray(v.images) ? v.images : [],
        }))
      : DEFAULT_FLAGS_VARIANTS.map((v) => ({ ...v }));

  return {
    fabrics: mergedFabrics,
    variants,
    lastUpdated: raw.lastUpdated || new Date().toISOString(),
  };
}

export function getLocalFlagsCatalog(): FlagsCatalogConfig {
  if (typeof window === 'undefined') {
    return mergeFlagsCatalog(null);
  }
  try {
    const raw = localStorage.getItem(FLAGS_STORAGE_KEY);
    if (!raw) return mergeFlagsCatalog(null);
    return mergeFlagsCatalog(JSON.parse(raw));
  } catch {
    return mergeFlagsCatalog(null);
  }
}

/**
 * Fetch Flags fabrics & variants directly from Supabase tables `flag_fabrics` and `flag_variants`
 */
export async function fetchFlagsCatalog(): Promise<FlagsCatalogConfig> {
  const localCatalog = getLocalFlagsCatalog();

  try {
    const [fabricsRes, variantsRes] = await Promise.all([
      supabase.from('flag_fabrics').select('*').order('sort_order', { ascending: true }),
      supabase.from('flag_variants').select('*').order('sort_order', { ascending: true }),
    ]);

    if (
      !fabricsRes.error &&
      !variantsRes.error &&
      fabricsRes.data &&
      fabricsRes.data.length > 0 &&
      variantsRes.data &&
      variantsRes.data.length > 0
    ) {
      const fabricsMap: Record<string, FlagFabricInfo> = { ...DEFAULT_FLAGS_FABRICS };
      fabricsRes.data.forEach((row: any) => {
        const fId = row.id as FlagFabricId;
        fabricsMap[fId] = {
          id: fId,
          name: row.name,
          shortName: row.short_name || row.name,
          tagline: row.tagline || '',
          description: row.description || '',
          badge: row.badge || '',
          images: parseJsonArray(row.images),
          features: parseJsonArray(row.features),
        };
      });

      const variantsList: FlagVariant[] = variantsRes.data.map((row: any) => {
        const fId = row.fabric_id as FlagFabricId;
        return {
          id: row.id,
          fabricId: fId,
          fabricName: fabricsMap[fId]?.name || row.fabric_name,
          size: row.size,
          printSide: row.print_side,
          price: Number(row.price) || 0,
          inStock: row.in_stock !== undefined ? Boolean(row.in_stock) : true,
          images: parseJsonArray(row.images),
        };
      });

      const liveCatalog = mergeFlagsCatalog({
        fabrics: fabricsMap as Record<FlagFabricId, FlagFabricInfo>,
        variants: variantsList,
        lastUpdated: new Date().toISOString(),
      });

      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(FLAGS_STORAGE_KEY, JSON.stringify(liveCatalog));
        } catch {}
      }

      return liveCatalog;
    }
  } catch (err) {
    console.warn('Supabase flags tables fetch failed, using local cache:', err);
  }

  return localCatalog;
}

/**
 * Save all Flag Fabrics and Flag Variants directly to Supabase `flag_fabrics` and `flag_variants`
 */
export async function saveFlagsCatalog(
  catalog: FlagsCatalogConfig
): Promise<{ success: boolean; error?: string }> {
  const nowIso = new Date().toISOString();
  const payloadCatalog: FlagsCatalogConfig = {
    ...catalog,
    lastUpdated: nowIso,
  };

  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(new CustomEvent(FLAGS_UPDATED_EVENT, { detail: payloadCatalog }));
      if ('BroadcastChannel' in window) {
        const bc = new BroadcastChannel(FLAGS_CHANNEL_NAME);
        bc.postMessage(payloadCatalog);
        bc.close();
      }
    } catch {}

    try {
      localStorage.setItem(FLAGS_STORAGE_KEY, JSON.stringify(payloadCatalog));
    } catch {}
  }

  try {
    const fabricOrder: FlagFabricId[] = ['satin', 'heavy', 'umbrella'];
    const fabricRows = fabricOrder.map((fId, idx) => {
      const f = payloadCatalog.fabrics[fId];
      return {
        id: f.id,
        name: f.name.trim(),
        short_name: f.shortName.trim(),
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
      .from('flag_fabrics')
      .upsert(fabricRows, { onConflict: 'id' });

    if (fabricsError) {
      return { success: false, error: fabricsError.message };
    }

    const variantRows = payloadCatalog.variants.map((v, idx) => ({
      id: v.id,
      fabric_id: v.fabricId,
      fabric_name: payloadCatalog.fabrics[v.fabricId]?.name || v.fabricName,
      size: v.size.trim(),
      print_side: v.printSide,
      price: Number(v.price) || 0,
      in_stock: Boolean(v.inStock),
      images: v.images || [],
      sort_order: idx + 1,
      updated_at: nowIso,
    }));

    const { error: variantsError } = await supabase
      .from('flag_variants')
      .upsert(variantRows, { onConflict: 'id' });

    if (variantsError) {
      return { success: false, error: variantsError.message };
    }

    // Remove any deleted variants from DB
    const { data: existingRows } = await supabase.from('flag_variants').select('id');
    if (existingRows && Array.isArray(existingRows)) {
      const keepIds = new Set(variantRows.map((r) => r.id));
      const toDelete = existingRows.map((r: any) => r.id).filter((id: string) => !keepIds.has(id));
      if (toDelete.length > 0) {
        await supabase.from('flag_variants').delete().in('id', toDelete);
      }
    }

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Database connection error' };
  }
}

export function subscribeToFlagsCatalog(
  onUpdate: (catalog: FlagsCatalogConfig) => void
): () => void {
  if (typeof window === 'undefined') return () => {};

  const handleCustomEvent = (e: Event) => {
    const detail = (e as CustomEvent).detail;
    if (detail && detail.fabrics && detail.variants) {
      onUpdate(mergeFlagsCatalog(detail));
    }
  };
  window.addEventListener(FLAGS_UPDATED_EVENT, handleCustomEvent);

  let bc: BroadcastChannel | null = null;
  if ('BroadcastChannel' in window) {
    bc = new BroadcastChannel(FLAGS_CHANNEL_NAME);
    bc.onmessage = (event) => {
      if (event.data && event.data.fabrics && event.data.variants) {
        onUpdate(mergeFlagsCatalog(event.data));
      }
    };
  }

  const handleStorageEvent = (e: StorageEvent) => {
    if (e.key === FLAGS_STORAGE_KEY && e.newValue) {
      try {
        onUpdate(mergeFlagsCatalog(JSON.parse(e.newValue)));
      } catch {}
    }
  };
  window.addEventListener('storage', handleStorageEvent);

  const channel = supabase
    .channel('flags_tables_realtime')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'flag_fabrics' },
      () => {
        fetchFlagsCatalog().then(onUpdate);
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'flag_variants' },
      () => {
        fetchFlagsCatalog().then(onUpdate);
      }
    )
    .subscribe();

  return () => {
    window.removeEventListener(FLAGS_UPDATED_EVENT, handleCustomEvent);
    window.removeEventListener('storage', handleStorageEvent);
    if (bc) bc.close();
    supabase.removeChannel(channel);
  };
}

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
        canvas.toBlob((blob) => resolve(blob || file), 'image/jpeg', 0.86);
      };
      img.onerror = () => resolve(file);
      img.src = e.target?.result as string;
    };
    reader.onerror = () => resolve(file);
    reader.readAsDataURL(file);
  });
}

export async function uploadFlagImageToStorage(
  file: File,
  folder: string
): Promise<{ url?: string; error?: string }> {
  try {
    const blob = await compressImageToBlob(file);
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/\.[^.]+$/, '');
    const filePath = `flags/${folder}/${Date.now()}-${safeName || 'flag'}.jpg`;

    const { error: uploadError } = await supabase.storage
      .from(PRODUCT_IMAGES_BUCKET)
      .upload(filePath, blob, {
        contentType: 'image/jpeg',
        cacheControl: '3600',
        upsert: true,
      });

    if (uploadError) return { error: uploadError.message };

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

export async function deleteFlagImageFromStorage(publicUrl: string): Promise<void> {
  try {
    const marker = `/storage/v1/object/public/${PRODUCT_IMAGES_BUCKET}/`;
    const idx = publicUrl.indexOf(marker);
    if (idx === -1) return;
    const objectPath = decodeURIComponent(publicUrl.slice(idx + marker.length));
    if (objectPath) {
      await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove([objectPath]);
    }
  } catch {}
}
