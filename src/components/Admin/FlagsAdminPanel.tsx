'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Save,
  Upload,
  Trash2,
  Star,
  Image as ImageIcon,
  ExternalLink,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Plus,
  Layers,
  Flag,
} from 'lucide-react';
import {
  DEFAULT_FLAGS_CATALOG,
  FlagFabricId,
  FlagsCatalogConfig,
} from '@/data/flagsData';
import {
  fetchFlagsCatalog,
  getLocalFlagsCatalog,
  saveFlagsCatalog,
  uploadFlagImageToStorage,
  deleteFlagImageFromStorage,
} from '@/utils/flagsPricing';

const FABRIC_IDS: FlagFabricId[] = ['satin', 'heavy', 'umbrella'];

export default function FlagsAdminPanel() {
  const [catalog, setCatalog] = useState<FlagsCatalogConfig>(DEFAULT_FLAGS_CATALOG);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [activeFabricTab, setActiveFabricTab] = useState<FlagFabricId>('satin');
  const [variantFilter, setVariantFilter] = useState<'all' | FlagFabricId>('all');
  const [urlInputs, setUrlInputs] = useState<Record<FlagFabricId, string>>({
    satin: '',
    heavy: '',
    umbrella: '',
  });
  const [variantUrlInputs, setVariantUrlInputs] = useState<Record<string, string>>({});
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'warning';
    text: string;
  } | null>(null);

  useEffect(() => {
    const local = getLocalFlagsCatalog();
    setCatalog(local);
    fetchFlagsCatalog()
      .then((live) => setCatalog(live))
      .finally(() => setIsLoading(false));
  }, []);

  const showBanner = (type: 'success' | 'warning', text: string) => {
    setStatusBanner({ type, text });
    setTimeout(() => setStatusBanner(null), 5000);
  };

  const persistCatalog = async (nextCatalog: FlagsCatalogConfig, customMsg?: string) => {
    setIsSaving(true);
    const res = await saveFlagsCatalog(nextCatalog);
    setIsSaving(false);
    if (res.success) {
      showBanner(
        'success',
        customMsg || '✓ Flags prices & images saved to Supabase and live on /flags!'
      );
    } else {
      showBanner(
        'warning',
        `Saved locally. Supabase sync note: ${res.error || 'Check database connection'}`
      );
    }
  };

  const handleFabricFileUpload = async (fabricId: FlagFabricId, file: File) => {
    try {
      setUploadingKey(`fabric-${fabricId}`);
      const { url, error } = await uploadFlagImageToStorage(file, fabricId);
      if (error || !url) {
        showBanner(
          'warning',
          `Storage upload failed: ${error || 'Unknown error'}. Make sure the "product-images" bucket SQL has been run in Supabase.`
        );
        return;
      }

      const next: FlagsCatalogConfig = {
        ...catalog,
        fabrics: {
          ...catalog.fabrics,
          [fabricId]: {
            ...catalog.fabrics[fabricId],
            images: [...catalog.fabrics[fabricId].images, url],
          },
        },
      };
      setCatalog(next);
      await persistCatalog(
        next,
        `✓ Image uploaded to Supabase Storage for ${catalog.fabrics[fabricId].name} & synced live!`
      );
    } catch {
      showBanner('warning', 'Failed to upload image to Supabase Storage.');
    } finally {
      setUploadingKey(null);
    }
  };

  const handleAddFabricUrl = async (fabricId: FlagFabricId) => {
    const url = urlInputs[fabricId]?.trim();
    if (!url) return;
    const next: FlagsCatalogConfig = {
      ...catalog,
      fabrics: {
        ...catalog.fabrics,
        [fabricId]: {
          ...catalog.fabrics[fabricId],
          images: [...catalog.fabrics[fabricId].images, url],
        },
      },
    };
    setCatalog(next);
    setUrlInputs((prev) => ({ ...prev, [fabricId]: '' }));
    await persistCatalog(next, `✓ Image URL added to ${catalog.fabrics[fabricId].name}!`);
  };

  const handleSetPrimaryFabricImage = async (fabricId: FlagFabricId, idx: number) => {
    const imgs = [...catalog.fabrics[fabricId].images];
    const [picked] = imgs.splice(idx, 1);
    imgs.unshift(picked);
    const next: FlagsCatalogConfig = {
      ...catalog,
      fabrics: {
        ...catalog.fabrics,
        [fabricId]: {
          ...catalog.fabrics[fabricId],
          images: imgs,
        },
      },
    };
    setCatalog(next);
    await persistCatalog(next, '✓ Primary preview image updated!');
  };

  const handleDeleteFabricImage = async (fabricId: FlagFabricId, idx: number) => {
    const removedUrl = catalog.fabrics[fabricId].images[idx];
    if (removedUrl) {
      await deleteFlagImageFromStorage(removedUrl);
    }
    const imgs = catalog.fabrics[fabricId].images.filter((_, i) => i !== idx);
    const next: FlagsCatalogConfig = {
      ...catalog,
      fabrics: {
        ...catalog.fabrics,
        [fabricId]: {
          ...catalog.fabrics[fabricId],
          images: imgs,
        },
      },
    };
    setCatalog(next);
    await persistCatalog(next, '✓ Image removed.');
  };

  const handleVariantPriceChange = (variantId: string, price: number) => {
    setCatalog((prev) => ({
      ...prev,
      variants: prev.variants.map((v) =>
        v.id === variantId ? { ...v, price: isNaN(price) ? 0 : price } : v
      ),
    }));
  };

  const handleVariantStockToggle = (variantId: string, inStock: boolean) => {
    setCatalog((prev) => ({
      ...prev,
      variants: prev.variants.map((v) =>
        v.id === variantId ? { ...v, inStock } : v
      ),
    }));
  };

  const handleVariantFileUpload = async (variantId: string, file: File) => {
    try {
      setUploadingKey(`var-${variantId}`);
      const { url, error } = await uploadFlagImageToStorage(file, `variants/${variantId}`);
      if (error || !url) {
        showBanner(
          'warning',
          `Storage upload failed: ${error || 'Unknown error'}. Make sure the "product-images" bucket SQL has been run in Supabase.`
        );
        return;
      }

      const next: FlagsCatalogConfig = {
        ...catalog,
        variants: catalog.variants.map((v) =>
          v.id === variantId ? { ...v, images: [...(v.images || []), url] } : v
        ),
      };
      setCatalog(next);
      await persistCatalog(next, '✓ Variant image uploaded to Supabase Storage & synced!');
    } catch {
      showBanner('warning', 'Failed to upload variant image.');
    } finally {
      setUploadingKey(null);
    }
  };

  const handleAddVariantUrl = async (variantId: string) => {
    const url = variantUrlInputs[variantId]?.trim();
    if (!url) return;
    const next: FlagsCatalogConfig = {
      ...catalog,
      variants: catalog.variants.map((v) =>
        v.id === variantId ? { ...v, images: [...(v.images || []), url] } : v
      ),
    };
    setCatalog(next);
    setVariantUrlInputs((prev) => ({ ...prev, [variantId]: '' }));
    await persistCatalog(next, '✓ Variant image URL added!');
  };

  const handleRemoveVariantImage = async (variantId: string, idx: number) => {
    const target = catalog.variants.find((v) => v.id === variantId);
    const removedUrl = target?.images?.[idx];
    if (removedUrl) {
      await deleteFlagImageFromStorage(removedUrl);
    }
    const next: FlagsCatalogConfig = {
      ...catalog,
      variants: catalog.variants.map((v) =>
        v.id === variantId
          ? { ...v, images: (v.images || []).filter((_, i) => i !== idx) }
          : v
      ),
    };
    setCatalog(next);
    await persistCatalog(next, '✓ Variant image removed.');
  };

  const currentFabric = catalog.fabrics[activeFabricTab];
  const filteredVariants =
    variantFilter === 'all'
      ? catalog.variants
      : catalog.variants.filter((v) => v.fabricId === variantFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-serif font-bold text-white flex items-center gap-2.5">
            <Flag size={22} className="text-[#dfad2d]" />
            Flags Catalog &amp; Configurator Controls
          </h2>
          <p className="text-xs text-gray-400 mt-1">
            Upload images to Supabase Storage for Satin, Heavy Fabric, and Umbrella Fabric flags, and set live INR prices for all {catalog.variants.length} flag variants.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/flags"
            target="_blank"
            className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-gray-200 flex items-center gap-1.5 transition-colors"
          >
            <span>Open /flags</span>
            <ExternalLink size={13} />
          </Link>
          <button
            type="button"
            onClick={() => persistCatalog(catalog)}
            disabled={isSaving}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#b8860b] to-[#dfad2d] text-gray-950 font-bold text-xs flex items-center gap-2 shadow-lg shadow-[#dfad2d]/20 hover:scale-105 transition-all cursor-pointer disabled:opacity-50"
          >
            {isSaving ? (
              <Loader2 size={15} className="animate-spin text-gray-950" />
            ) : (
              <Save size={15} />
            )}
            Save All Flags Changes
          </button>
        </div>
      </div>

      {statusBanner && (
        <div
          className={`p-3.5 rounded-2xl border flex items-center gap-2.5 text-xs font-semibold ${
            statusBanner.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
          }`}
        >
          {statusBanner.type === 'success' ? (
            <CheckCircle2 size={16} className="shrink-0" />
          ) : (
            <AlertCircle size={16} className="shrink-0" />
          )}
          <span>{statusBanner.text}</span>
        </div>
      )}

      {isLoading ? (
        <div className="p-12 text-center text-gray-400 text-sm flex items-center justify-center gap-2">
          <Loader2 size={18} className="animate-spin text-[#dfad2d]" />
          Loading Flags Catalog...
        </div>
      ) : (
        <>
          {/* SECTION 1: FABRIC IMAGES */}
          <div className="p-6 rounded-3xl bg-[#111520] border border-gray-800 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <ImageIcon size={17} className="text-[#dfad2d]" />
                  Flag Fabric Preview Galleries
                </h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  Images are stored in Supabase Storage (`product-images`) and appear on /flags when the customer picks that fabric.
                </p>
              </div>

              <div className="flex items-center gap-1 bg-black/50 p-1 rounded-xl border border-gray-800">
                {FABRIC_IDS.map((fId) => (
                  <button
                    key={fId}
                    type="button"
                    onClick={() => setActiveFabricTab(fId)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      activeFabricTab === fId
                        ? 'bg-[#dfad2d] text-black shadow'
                        : 'text-gray-400 hover:text-white'
                    }`}
                  >
                    {catalog.fabrics[fId].shortName} ({catalog.fabrics[fId].images.length})
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                  Fabric Full Name (Stored in DB)
                </label>
                <input
                  type="text"
                  value={currentFabric.name}
                  onChange={(e) => {
                    const newName = e.target.value;
                    setCatalog((prev) => ({
                      ...prev,
                      fabrics: {
                        ...prev.fabrics,
                        [activeFabricTab]: {
                          ...prev.fabrics[activeFabricTab],
                          name: newName,
                        },
                      },
                      variants: prev.variants.map((v) =>
                        v.fabricId === activeFabricTab ? { ...v, fabricName: newName } : v
                      ),
                    }));
                  }}
                  className="w-full px-3.5 py-2 bg-black/50 border border-gray-700 rounded-xl text-xs font-bold text-white focus:outline-none focus:border-[#dfad2d]"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                  Short Tab Name
                </label>
                <input
                  type="text"
                  value={currentFabric.shortName}
                  onChange={(e) =>
                    setCatalog((prev) => ({
                      ...prev,
                      fabrics: {
                        ...prev.fabrics,
                        [activeFabricTab]: {
                          ...prev.fabrics[activeFabricTab],
                          shortName: e.target.value,
                        },
                      },
                    }))
                  }
                  className="w-full px-3.5 py-2 bg-black/50 border border-gray-700 rounded-xl text-xs text-white focus:outline-none focus:border-[#dfad2d]"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                  Fabric Badge
                </label>
                <input
                  type="text"
                  value={currentFabric.badge}
                  onChange={(e) =>
                    setCatalog((prev) => ({
                      ...prev,
                      fabrics: {
                        ...prev.fabrics,
                        [activeFabricTab]: {
                          ...prev.fabrics[activeFabricTab],
                          badge: e.target.value,
                        },
                      },
                    }))
                  }
                  className="w-full px-3.5 py-2 bg-black/50 border border-gray-700 rounded-xl text-xs text-[#dfad2d] font-semibold focus:outline-none focus:border-[#dfad2d]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                  Fabric Tagline
                </label>
                <input
                  type="text"
                  value={currentFabric.tagline}
                  onChange={(e) =>
                    setCatalog((prev) => ({
                      ...prev,
                      fabrics: {
                        ...prev.fabrics,
                        [activeFabricTab]: {
                          ...prev.fabrics[activeFabricTab],
                          tagline: e.target.value,
                        },
                      },
                    }))
                  }
                  className="w-full px-3.5 py-2 bg-black/50 border border-gray-700 rounded-xl text-xs text-white focus:outline-none focus:border-[#dfad2d]"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                  Fabric Description
                </label>
                <input
                  type="text"
                  value={currentFabric.description}
                  onChange={(e) =>
                    setCatalog((prev) => ({
                      ...prev,
                      fabrics: {
                        ...prev.fabrics,
                        [activeFabricTab]: {
                          ...prev.fabrics[activeFabricTab],
                          description: e.target.value,
                        },
                      },
                    }))
                  }
                  className="w-full px-3.5 py-2 bg-black/50 border border-gray-700 rounded-xl text-xs text-white focus:outline-none focus:border-[#dfad2d]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
              {currentFabric.images.map((img, idx) => (
                <div
                  key={`${img.slice(0, 25)}-${idx}`}
                  className="group relative aspect-[3/4] rounded-xl overflow-hidden border border-gray-700 bg-black/50"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img}
                    alt={`${currentFabric.name} ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                  {idx === 0 && (
                    <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded bg-[#dfad2d] text-black text-[9px] font-bold">
                      PRIMARY
                    </span>
                  )}
                  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                    {idx !== 0 && (
                      <button
                        type="button"
                        onClick={() => handleSetPrimaryFabricImage(activeFabricTab, idx)}
                        title="Set as Primary"
                        className="p-1.5 rounded-lg bg-[#dfad2d] text-black hover:scale-110 transition-transform cursor-pointer"
                      >
                        <Star size={13} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteFabricImage(activeFabricTab, idx)}
                      title="Delete Image"
                      className="p-1.5 rounded-lg bg-red-600 text-white hover:scale-110 transition-transform cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}

              <label className="aspect-[3/4] rounded-xl border-2 border-dashed border-gray-700 hover:border-[#dfad2d] bg-black/30 flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors p-3 text-center">
                {uploadingKey === `fabric-${activeFabricTab}` ? (
                  <Loader2 size={20} className="animate-spin text-[#dfad2d]" />
                ) : (
                  <Upload size={20} className="text-[#dfad2d]" />
                )}
                <span className="text-[11px] font-semibold text-gray-300">
                  Upload Photo
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFabricFileUpload(activeFabricTab, file);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>

            <div className="flex gap-2">
              <input
                type="url"
                value={urlInputs[activeFabricTab]}
                onChange={(e) =>
                  setUrlInputs((prev) => ({ ...prev, [activeFabricTab]: e.target.value }))
                }
                placeholder={`Paste image URL for ${currentFabric.name} (https://... or /images/...)`}
                className="flex-1 px-3.5 py-2 bg-black/50 border border-gray-700 rounded-xl text-xs text-white focus:outline-none focus:border-[#dfad2d]"
              />
              <button
                type="button"
                onClick={() => handleAddFabricUrl(activeFabricTab)}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus size={14} /> Add URL
              </button>
            </div>
          </div>

          {/* SECTION 2: ALL FLAG VARIANTS */}
          <div className="p-6 rounded-3xl bg-[#111520] border border-gray-800 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Layers size={17} className="text-[#dfad2d]" />
                  All Flag Variants Pricing &amp; Images ({catalog.variants.length})
                </h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  Set exact INR prices, stock status, and optional per-variant override images.
                </p>
              </div>

              <div className="flex items-center gap-1 bg-black/50 p-1 rounded-xl border border-gray-800">
                <button
                  type="button"
                  onClick={() => setVariantFilter('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    variantFilter === 'all'
                      ? 'bg-[#dfad2d] text-black'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  All
                </button>
                {FABRIC_IDS.map((fId) => (
                  <button
                    key={fId}
                    type="button"
                    onClick={() => setVariantFilter(fId)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      variantFilter === fId
                        ? 'bg-[#dfad2d] text-black'
                        : 'text-gray-400 hover:text-white'
                    }`}
                  >
                    {catalog.fabrics[fId].shortName}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredVariants.map((variant) => {
                const vImages = variant.images || [];
                return (
                  <div
                    key={variant.id}
                    className="p-4 rounded-2xl bg-black/40 border border-gray-800 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#dfad2d]/15 text-[#dfad2d] border border-[#dfad2d]/30">
                            {variant.fabricName}
                          </span>
                          <span className="text-xs font-mono font-bold text-white">
                            {variant.size}
                          </span>
                        </div>
                        <div className="text-sm font-semibold text-gray-200 mt-1.5">
                          {variant.printSide}
                        </div>
                      </div>

                      <label className="flex items-center gap-1.5 text-xs text-gray-300 cursor-pointer shrink-0">
                        <input
                          type="checkbox"
                          checked={variant.inStock}
                          onChange={(e) =>
                            handleVariantStockToggle(variant.id, e.target.checked)
                          }
                          className="accent-[#dfad2d] w-4 h-4 cursor-pointer"
                        />
                        <span>{variant.inStock ? 'In Stock' : 'Out'}</span>
                      </label>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="w-36">
                        <label className="text-[10px] text-gray-400 block mb-1">
                          Price (₹ INR)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={variant.price}
                          onChange={(e) =>
                            handleVariantPriceChange(variant.id, Number(e.target.value))
                          }
                          className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm font-bold text-emerald-400 focus:outline-none focus:border-[#dfad2d]"
                        />
                      </div>

                      <div className="flex-1">
                        <label className="text-[10px] text-gray-400 block mb-1">
                          Variant Image Override (Optional)
                        </label>
                        <div className="flex items-center gap-2">
                          <label className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-gray-700 text-xs font-semibold text-gray-200 flex items-center gap-1.5 cursor-pointer shrink-0">
                            {uploadingKey === `var-${variant.id}` ? (
                              <Loader2 size={13} className="animate-spin text-[#dfad2d]" />
                            ) : (
                              <Upload size={13} className="text-[#dfad2d]" />
                            )}
                            <span>Upload</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) handleVariantFileUpload(variant.id, f);
                                e.target.value = '';
                              }}
                            />
                          </label>
                          <input
                            type="url"
                            value={variantUrlInputs[variant.id] || ''}
                            onChange={(e) =>
                              setVariantUrlInputs((prev) => ({
                                ...prev,
                                [variant.id]: e.target.value,
                              }))
                            }
                            placeholder="Or paste URL..."
                            className="flex-1 min-w-0 px-2.5 py-2 bg-gray-900 border border-gray-700 rounded-lg text-xs text-white focus:outline-none focus:border-[#dfad2d]"
                          />
                          <button
                            type="button"
                            onClick={() => handleAddVariantUrl(variant.id)}
                            className="px-2.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>

                    {vImages.length > 0 && (
                      <div className="flex items-center gap-2 pt-1 overflow-x-auto">
                        {vImages.map((img, i) => (
                          <div
                            key={`${variant.id}-img-${i}`}
                            className="relative w-12 h-14 rounded-lg overflow-hidden border border-gray-700 shrink-0 group"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={img} alt="" className="w-full h-full object-cover" />
                            <button
                              type="button"
                              onClick={() => handleRemoveVariantImage(variant.id, i)}
                              className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center text-red-400 cursor-pointer"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
