'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import {
  ChevronRight,
  Check,
  CheckCircle2,
  Send,
  MessageCircle,
  Sparkles,
  Layers,
  Ruler,
  Scissors,
  Plus,
  Minus,
  Maximize2,
  X,
  ShieldCheck,
  Truck,
  Award,
  Calendar,
  Building,
  MapPin,
} from 'lucide-react';
import {
  StoleFabricId,
  StolesCatalogConfig,
  StoleVariant,
} from '@/data/stolesData';
import {
  fetchStolesCatalog,
  getLocalStolesCatalog,
  subscribeToStolesCatalog,
} from '@/utils/stolesPricing';
import { getWhatsAppSupportUrl } from '@/utils/contact';
import { supabase } from '@/utils/supabase/client';
import { getCachedUserProfile, getUserProfile } from '@/utils/userProfile';

interface StolesConfiguratorProps {
  initialCatalog: StolesCatalogConfig;
}

const FABRIC_ORDER: StoleFabricId[] = ['heavy', 'satin', 'velvet'];

export default function StolesConfigurator({ initialCatalog }: StolesConfiguratorProps) {
  const [catalog, setCatalog] = useState<StolesCatalogConfig>(initialCatalog);
  const configuratorRef = useRef<HTMLDivElement | null>(null);

  // Selected configuration state
  const [selectedFabricId, setSelectedFabricId] = useState<StoleFabricId>('heavy');
  const [selectedSize, setSelectedSize] = useState<string>('6" x 76"');
  const [selectedLayer, setSelectedLayer] = useState<'Double Layer' | 'Single Layer' | null>('Double Layer');
  const [selectedFinish, setSelectedFinish] = useState<string>('With Tassel');
  const [quantity, setQuantity] = useState<number>(1);

  // Gallery & modals
  const [activeImageIdx, setActiveImageIdx] = useState<number>(0);
  const [isZoomOpen, setIsZoomOpen] = useState<boolean>(false);
  const [compareFilter, setCompareFilter] = useState<'all' | StoleFabricId>('all');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Enquiry Modal state (matching Sashcraft Enquiries model)
  const [isEnquiryModalOpen, setIsEnquiryModalOpen] = useState<boolean>(false);
  const [isSubmittingEnquiry, setIsSubmittingEnquiry] = useState<boolean>(false);
  const [enquirySuccessRef, setEnquirySuccessRef] = useState<string | null>(null);
  const [enquiryForm, setEnquiryForm] = useState({
    fullName: '',
    phone: '',
    email: '',
    address: '',
    organization: '',
    eventDate: '',
    notes: '',
  });

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3200);
  };

  // Load live catalog from Supabase + subscribe to realtime updates
  useEffect(() => {
    const local = getLocalStolesCatalog();
    if (
      local?.lastUpdated &&
      (!initialCatalog?.lastUpdated || local.lastUpdated > initialCatalog.lastUpdated)
    ) {
      setCatalog(local);
    }

    fetchStolesCatalog().then((live) => {
      if (live) setCatalog(live);
    });

    const unsubCatalog = subscribeToStolesCatalog((updated) => {
      setCatalog(updated);
    });

    // Deep-link support (?variant=... or ?fabric=...)
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const variantParam = params.get('variant');
      const fabricParam = params.get('fabric') as StoleFabricId | null;

      if (variantParam) {
        const found = (local?.variants || initialCatalog.variants).find(
          (v) => v.id === variantParam
        );
        if (found) {
          setSelectedFabricId(found.fabricId);
          setSelectedSize(found.size);
          setSelectedLayer(found.layer);
          setSelectedFinish(found.finish);
        }
      } else if (fabricParam && FABRIC_ORDER.includes(fabricParam)) {
        const firstForFabric = (local?.variants || initialCatalog.variants).find(
          (v) => v.fabricId === fabricParam
        );
        if (firstForFabric) {
          setSelectedFabricId(firstForFabric.fabricId);
          setSelectedSize(firstForFabric.size);
          setSelectedLayer(firstForFabric.layer);
          setSelectedFinish(firstForFabric.finish);
        }
      }
    }

    // Pre-fill user profile for Enquiry modal
    const cachedUser = getCachedUserProfile();
    if (cachedUser) {
      setEnquiryForm((prev) => ({
        ...prev,
        fullName: prev.fullName || cachedUser.fullName || '',
        phone: prev.phone || cachedUser.phone || '',
        email: prev.email || cachedUser.email || '',
        address: prev.address || cachedUser.address || '',
      }));
    }
    getUserProfile().then((profile) => {
      if (profile) {
        setEnquiryForm((prev) => ({
          ...prev,
          fullName: prev.fullName || profile.fullName || '',
          phone: prev.phone || profile.phone || '',
          email: prev.email || profile.email || '',
          address: prev.address || profile.address || '',
        }));
      }
    });

    return () => {
      unsubCatalog();
    };
  }, [initialCatalog]);

  // Derived valid options for current selections
  const fabricVariants = useMemo(
    () => catalog.variants.filter((v) => v.fabricId === selectedFabricId),
    [catalog.variants, selectedFabricId]
  );

  const availableSizes = useMemo(
    () => Array.from(new Set(fabricVariants.map((v) => v.size))),
    [fabricVariants]
  );

  const sizeVariants = useMemo(
    () => fabricVariants.filter((v) => v.size === selectedSize),
    [fabricVariants, selectedSize]
  );

  const availableLayers = useMemo(() => {
    const layers = sizeVariants
      .map((v) => v.layer)
      .filter((l): l is 'Double Layer' | 'Single Layer' => l !== null);
    return Array.from(new Set(layers));
  }, [sizeVariants]);

  const showLayerSelector = availableLayers.length > 0;

  const layerVariants = useMemo(() => {
    if (!showLayerSelector) return sizeVariants;
    return sizeVariants.filter((v) => v.layer === selectedLayer);
  }, [sizeVariants, showLayerSelector, selectedLayer]);

  const availableFinishes = useMemo(
    () => Array.from(new Set(layerVariants.map((v) => v.finish))),
    [layerVariants]
  );

  const activeVariant: StoleVariant = useMemo(() => {
    const exact = layerVariants.find((v) => v.finish === selectedFinish);
    if (exact) return exact;
    return layerVariants[0] || sizeVariants[0] || fabricVariants[0] || catalog.variants[0];
  }, [layerVariants, selectedFinish, sizeVariants, fabricVariants, catalog.variants]);

  const activeFabric = catalog.fabrics[selectedFabricId] || catalog.fabrics.heavy;

  // Images for preview: variant-specific images if set by admin, otherwise fabric images
  const previewImages = useMemo(() => {
    if (activeVariant?.images && activeVariant.images.length > 0) {
      return activeVariant.images;
    }
    return activeFabric.images;
  }, [activeVariant, activeFabric]);

  // Keep activeImageIdx in bounds
  useEffect(() => {
    if (activeImageIdx >= previewImages.length) {
      setActiveImageIdx(0);
    }
  }, [previewImages.length, activeImageIdx]);

  // Sync URL query silently for deep linking
  useEffect(() => {
    if (typeof window !== 'undefined' && activeVariant?.id) {
      const url = new URL(window.location.href);
      url.searchParams.set('fabric', selectedFabricId);
      url.searchParams.set('variant', activeVariant.id);
      window.history.replaceState({}, '', url.toString());
    }
  }, [selectedFabricId, activeVariant?.id]);

  // Dynamic cascade handlers so user NEVER hits an invalid combo
  const handleSelectFabric = (fabricId: StoleFabricId) => {
    setSelectedFabricId(fabricId);
    setActiveImageIdx(0);

    const nextFabricVars = catalog.variants.filter((v) => v.fabricId === fabricId);
    const nextSizes = Array.from(new Set(nextFabricVars.map((v) => v.size)));
    const nextSize = nextSizes.includes(selectedSize) ? selectedSize : nextSizes[0];
    setSelectedSize(nextSize);

    const nextSizeVars = nextFabricVars.filter((v) => v.size === nextSize);
    const nextLayers = Array.from(
      new Set(
        nextSizeVars
          .map((v) => v.layer)
          .filter((l): l is 'Double Layer' | 'Single Layer' => l !== null)
      )
    );
    const nextLayer =
      nextLayers.length > 0
        ? selectedLayer && nextLayers.includes(selectedLayer)
          ? selectedLayer
          : nextLayers[0]
        : null;
    setSelectedLayer(nextLayer);

    const nextLayerVars =
      nextLayers.length > 0
        ? nextSizeVars.filter((v) => v.layer === nextLayer)
        : nextSizeVars;
    const nextFinishes = nextLayerVars.map((v) => v.finish);
    const nextFinish = nextFinishes.includes(selectedFinish)
      ? selectedFinish
      : nextFinishes[0];
    setSelectedFinish(nextFinish);
  };

  const handleSelectSize = (size: string) => {
    setSelectedSize(size);
    const nextSizeVars = fabricVariants.filter((v) => v.size === size);
    const nextLayers = Array.from(
      new Set(
        nextSizeVars
          .map((v) => v.layer)
          .filter((l): l is 'Double Layer' | 'Single Layer' => l !== null)
      )
    );
    const nextLayer =
      nextLayers.length > 0
        ? selectedLayer && nextLayers.includes(selectedLayer)
          ? selectedLayer
          : nextLayers[0]
        : null;
    setSelectedLayer(nextLayer);

    const nextLayerVars =
      nextLayers.length > 0
        ? nextSizeVars.filter((v) => v.layer === nextLayer)
        : nextSizeVars;
    const nextFinishes = nextLayerVars.map((v) => v.finish);
    const nextFinish = nextFinishes.includes(selectedFinish)
      ? selectedFinish
      : nextFinishes[0];
    setSelectedFinish(nextFinish);
  };

  const handleSelectLayer = (layer: 'Double Layer' | 'Single Layer') => {
    setSelectedLayer(layer);
    const nextLayerVars = sizeVariants.filter((v) => v.layer === layer);
    const nextFinishes = nextLayerVars.map((v) => v.finish);
    const nextFinish = nextFinishes.includes(selectedFinish)
      ? selectedFinish
      : nextFinishes[0];
    setSelectedFinish(nextFinish);
  };

  const handleSelectVariantFromTable = (variant: StoleVariant) => {
    setSelectedFabricId(variant.fabricId);
    setSelectedSize(variant.size);
    setSelectedLayer(variant.layer);
    setSelectedFinish(variant.finish);
    setActiveImageIdx(0);
    configuratorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    showToast(`Loaded ${variant.fabricName} (${variant.size}) into configurator`);
  };

  // Calculations
  const unitPrice = activeVariant?.price || 0;
  const totalPrice = unitPrice * quantity;
  const layerLabel = activeVariant?.layer || 'Standard Single Layer';

  const selectionSummary = [
    activeFabric.name,
    activeVariant?.size,
    activeVariant?.layer ? activeVariant.layer : null,
    activeVariant?.finish,
  ]
    .filter(Boolean)
    .join(' • ');

  const handleWhatsAppEnquiry = () => {
    const msg =
      `*New Stole Enquiry - SashCraft*\n\n` +
      `*Category:* Stoles\n` +
      `*Fabric:* ${activeFabric.name}\n` +
      `*Size:* ${activeVariant.size}\n` +
      `*Layer:* ${layerLabel}\n` +
      `*Finish:* ${activeVariant.finish}\n` +
      `*Quantity:* ${quantity} units\n` +
      `*Unit Price:* ₹${unitPrice.toLocaleString('en-IN')}\n` +
      `*Total Estimate:* ₹${totalPrice.toLocaleString('en-IN')}\n` +
      (enquiryForm.fullName ? `*Name:* ${enquiryForm.fullName}\n` : '') +
      (enquiryForm.address ? `*Delivery Address:* ${enquiryForm.address}\n` : '') +
      (enquiryForm.organization ? `*Institution / Event:* ${enquiryForm.organization}\n` : '') +
      (enquiryForm.eventDate ? `*Event Date:* ${enquiryForm.eventDate}\n` : '') +
      (enquiryForm.notes ? `*Notes:* ${enquiryForm.notes}\n` : '') +
      `\nPlease share availability, mockups, and dispatch schedule.`;
    window.open(getWhatsAppSupportUrl(msg), '_blank', 'noopener,noreferrer');
  };

  const handleSubmitEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeVariant) return;
    setIsSubmittingEnquiry(true);

    const refCode = `SC-${Math.floor(100000 + Math.random() * 900000)}`;
    const nowIso = new Date().toISOString();

    const payload = {
      reference_id: refCode,
      product_name: `Stole - ${activeFabric.name}`,
      variant: `${activeVariant.size} | ${layerLabel} | ${activeVariant.finish}`,
      color: activeFabric.name,
      quantity: Number(quantity) || 1,
      unit_price: Number(unitPrice) || 0,
      total_price: Number(totalPrice) || 0,
      customer_name: enquiryForm.fullName.trim(),
      phone: enquiryForm.phone.trim(),
      email: enquiryForm.email.trim(),
      address: enquiryForm.address.trim() || null,
      organization: enquiryForm.organization.trim() || null,
      event_date: enquiryForm.eventDate || null,
      notes: enquiryForm.notes.trim() || `Selected: ${selectionSummary}`,
      status: 'pending',
      created_at: nowIso,
    };

    let insertedId: string | null = null;

    try {
      const { data, error } = await supabase
        .from('enquiries')
        .insert([payload])
        .select();

      if (error) {
        console.warn('Supabase enquiry insert warning:', error.message);
      } else if (data && data[0]) {
        insertedId = data[0].id?.toString() || null;
      }
    } catch (err) {
      console.warn('Supabase connection warning, recorded locally:', err);
    } finally {
      const detailedRecord = {
        ...payload,
        id: insertedId || `local-${Date.now()}`,
        ref: refCode,
        date: nowIso,
        product: payload.product_name,
        unitPrice: Number(unitPrice) || 0,
        totalPrice: Number(totalPrice) || 0,
        fullName: enquiryForm.fullName.trim(),
        address: enquiryForm.address.trim(),
        customNotes: payload.notes,
        eventDate: enquiryForm.eventDate,
      };

      try {
        const existing = JSON.parse(localStorage.getItem('sashcraft_enquiries') || '[]');
        existing.unshift(detailedRecord);
        localStorage.setItem('sashcraft_enquiries', JSON.stringify(existing));

        window.dispatchEvent(
          new CustomEvent('sashcraft_new_enquiry', { detail: detailedRecord })
        );

        if ('BroadcastChannel' in window) {
          const bc = new BroadcastChannel('sashcraft_enquiries_channel');
          bc.postMessage(detailedRecord);
          bc.close();
        }
      } catch (storageErr) {
        console.error('LocalStorage write error:', storageErr);
      }

      setIsSubmittingEnquiry(false);
      setEnquirySuccessRef(refCode);
    }
  };

  const filteredCompareVariants = useMemo(() => {
    if (compareFilter === 'all') return catalog.variants;
    return catalog.variants.filter((v) => v.fabricId === compareFilter);
  }, [catalog.variants, compareFilter]);

  return (
    <div className="min-h-screen bg-[#fdfbfb] text-[#171717] pt-28 lg:pt-32 pb-20">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 bg-gray-950 text-white px-5 py-3 rounded-2xl shadow-2xl border border-[#dfad2d]/40 flex items-center gap-2.5 text-sm font-medium animate-in fade-in slide-in-from-bottom-4 duration-200">
          <CheckCircle2 size={18} className="text-[#dfad2d] shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      <div className="max-w-[1400px] mx-auto px-4 sm:px-8 lg:px-12">
        {/* Top Bar: Breadcrumb */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <nav className="flex items-center gap-2 text-xs sm:text-sm text-gray-500 font-medium">
            <Link href="/" className="hover:text-[#b8860b] transition-colors">
              Home
            </Link>
            <ChevronRight size={14} className="text-gray-400" />
            <span className="text-gray-400">Categories</span>
            <ChevronRight size={14} className="text-gray-400" />
            <span className="text-[#b8860b] font-semibold">Stoles</span>
          </nav>
        </div>

        {/* Page Header */}
        <div className="mb-10 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#fdfaf2] border border-[#dfad2d]/30 text-[#b8860b] text-[11px] font-bold tracking-widest uppercase mb-3">
            <Sparkles size={13} />
            Interactive Stole Configurator
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-serif font-bold text-gray-900 tracking-tight">
            Custom Ceremonial Stoles
          </h1>
          <p className="text-gray-600 text-sm sm:text-base mt-3 leading-relaxed">
            Configure your stole by choosing your preferred fabric, dimensions, layer construction, and border lace or tassel finish. Instant pricing in INR with direct quote enquiry.
          </p>
        </div>

        {/* ================= SPLIT CONFIGURATOR ================= */}
        <div
          id="stoles-configurator"
          ref={configuratorRef}
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start"
        >
          {/* LEFT COLUMN: Sticky Preview */}
          <div className="lg:col-span-5 lg:sticky lg:top-28 space-y-5">
            <div className="bg-white rounded-3xl p-4 sm:p-5 border border-gray-100 shadow-[0_12px_40px_rgba(0,0,0,0.05)]">
              {/* Main Image Container */}
              <div
                onClick={() => setIsZoomOpen(true)}
                className="relative aspect-[4/5] w-full rounded-2xl overflow-hidden bg-[#f8f6f1] border border-gray-100 cursor-zoom-in group"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewImages[activeImageIdx] || '/hero-sash.jpg'}
                  alt={`${activeFabric.name} Stole`}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />

                {/* Top-Left Fabric Badge */}
                <div className="absolute top-3.5 left-3.5 flex flex-wrap gap-2">
                  <span className="px-3 py-1.5 rounded-full bg-white/90 backdrop-blur-md text-gray-900 text-xs font-bold shadow-sm border border-black/5">
                    {activeFabric.name}
                  </span>
                  <span className="px-3 py-1.5 rounded-full bg-[#b8860b]/95 text-white text-xs font-bold shadow-sm">
                    {activeFabric.badge}
                  </span>
                </div>

                {/* Top-Right Zoom Hint */}
                <div className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-white/85 backdrop-blur-md flex items-center justify-center text-gray-700 shadow-sm opacity-80 group-hover:opacity-100 transition-opacity">
                  <Maximize2 size={15} />
                </div>

                {/* Bottom Dynamic Badge: Size & Finish */}
                <div className="absolute inset-x-3.5 bottom-3.5 bg-gray-950/80 backdrop-blur-md text-white rounded-2xl p-3.5 border border-white/10">
                  <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-wider text-[#dfad2d] font-bold">
                    <span>{activeVariant?.size}</span>
                    <span>{activeVariant?.layer || 'Standard Single Layer'}</span>
                  </div>
                  <div className="text-sm font-semibold mt-0.5 truncate">
                    {activeVariant?.finish}
                  </div>
                </div>
              </div>

              {/* Thumbnail Gallery Strip */}
              {previewImages.length > 1 && (
                <div className="flex items-center gap-2.5 mt-3.5 overflow-x-auto pb-1">
                  {previewImages.map((img, idx) => (
                    <button
                      key={`${img.slice(0, 30)}-${idx}`}
                      type="button"
                      onClick={() => setActiveImageIdx(idx)}
                      className={`relative w-16 h-20 rounded-xl overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                        activeImageIdx === idx
                          ? 'border-[#b8860b] shadow-md scale-[1.02]'
                          : 'border-transparent opacity-70 hover:opacity-100'
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={img}
                        alt={`${activeFabric.name} preview ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* What's Included / Fabric Summary Card */}
            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-100 shadow-sm space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-serif font-bold text-lg text-gray-900">
                    {activeFabric.name}
                  </h3>
                  <p className="text-xs font-semibold text-[#b8860b] uppercase tracking-wider mt-0.5">
                    {activeFabric.tagline}
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                    activeVariant?.inStock
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-red-50 text-red-700 border border-red-200'
                  }`}
                >
                  {activeVariant?.inStock ? 'In Stock' : 'Out of Stock'}
                </span>
              </div>

              <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                {activeFabric.description}
              </p>

              <ul className="space-y-2 pt-1 border-t border-gray-100">
                {activeFabric.features.map((feat, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs sm:text-sm text-gray-700">
                    <CheckCircle2 size={15} className="text-[#b8860b] shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* RIGHT COLUMN: Step-by-Step Configurator Controls */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white rounded-3xl p-5 sm:p-8 border border-gray-100 shadow-[0_12px_40px_rgba(0,0,0,0.05)] space-y-7">
              {/* Live Price & Selection Header */}
              <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-gray-100">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                    Configured Unit Price
                  </span>
                  <div className="flex items-baseline gap-2.5 mt-1">
                    <span className="text-3xl sm:text-4xl font-serif font-bold text-gray-900">
                      ₹{unitPrice.toLocaleString('en-IN')}
                    </span>
                    <span className="text-xs font-medium text-gray-500">
                      per stole (incl. finish)
                    </span>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#b8860b] block">
                    Total ({quantity} {quantity === 1 ? 'piece' : 'pieces'})
                  </span>
                  <span className="text-2xl font-bold text-gray-900 font-serif">
                    ₹{totalPrice.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              {/* STEP 1: Select Fabric */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-800 flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#b8860b] text-white text-[11px] flex items-center justify-center font-bold">
                      1
                    </span>
                    Select Fabric
                  </label>
                  <span className="text-xs font-semibold text-[#b8860b]">
                    {activeFabric.name}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {FABRIC_ORDER.map((fId) => {
                    const fInfo = catalog.fabrics[fId];
                    const fPrices = catalog.variants
                      .filter((v) => v.fabricId === fId)
                      .map((v) => v.price);
                    const minP = fPrices.length > 0 ? Math.min(...fPrices) : 0;
                    const isSelected = selectedFabricId === fId;

                    return (
                      <button
                        key={fId}
                        type="button"
                        onClick={() => handleSelectFabric(fId)}
                        className={`text-left p-4 rounded-2xl border-2 transition-all cursor-pointer relative ${
                          isSelected
                            ? 'border-[#b8860b] bg-[#fdfaf2] shadow-md shadow-[#b8860b]/10'
                            : 'border-gray-100 bg-gray-50/60 hover:border-gray-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-bold text-sm text-gray-900">
                            {fInfo.name}
                          </span>
                          {isSelected && (
                            <span className="w-5 h-5 rounded-full bg-[#b8860b] text-white flex items-center justify-center">
                              <Check size={12} strokeWidth={3} />
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-gray-500 line-clamp-1">
                          {fInfo.tagline}
                        </p>
                        <div className="mt-2.5 text-xs font-bold text-[#b8860b]">
                          From ₹{minP.toLocaleString('en-IN')}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* STEP 2: Select Size */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-800 flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#b8860b] text-white text-[11px] flex items-center justify-center font-bold">
                      2
                    </span>
                    <Ruler size={14} className="text-[#b8860b]" />
                    Select Size
                  </label>
                  <span className="text-xs font-semibold text-gray-500">
                    {availableSizes.length} {availableSizes.length === 1 ? 'size' : 'sizes'} available
                  </span>
                </div>

                <div className="flex flex-wrap gap-3">
                  {availableSizes.map((size) => {
                    const isSelected = selectedSize === size;
                    return (
                      <button
                        key={size}
                        type="button"
                        onClick={() => handleSelectSize(size)}
                        className={`px-5 py-3 rounded-xl border-2 text-sm font-bold transition-all cursor-pointer flex items-center gap-2 ${
                          isSelected
                            ? 'border-[#b8860b] bg-[#fdfaf2] text-gray-900 shadow-sm'
                            : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300'
                        }`}
                      >
                        <span>{size}</span>
                        {isSelected && <Check size={15} className="text-[#b8860b]" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* STEP 3: Select Layer (Shown only when applicable) */}
              {showLayerSelector ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold uppercase tracking-wider text-gray-800 flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-[#b8860b] text-white text-[11px] flex items-center justify-center font-bold">
                        3
                      </span>
                      <Layers size={14} className="text-[#b8860b]" />
                      Select Layer
                    </label>
                    <span className="text-xs font-semibold text-[#b8860b]">
                      {selectedLayer}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    {availableLayers.map((layer) => {
                      const isSelected = selectedLayer === layer;
                      return (
                        <button
                          key={layer}
                          type="button"
                          onClick={() => handleSelectLayer(layer)}
                          className={`px-4 py-3.5 rounded-xl border-2 text-left transition-all cursor-pointer flex items-center justify-between ${
                            isSelected
                              ? 'border-[#b8860b] bg-[#fdfaf2] text-gray-900 shadow-sm'
                              : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300'
                          }`}
                        >
                          <div>
                            <div className="text-sm font-bold">{layer}</div>
                            <div className="text-[11px] text-gray-500 mt-0.5">
                              {layer === 'Double Layer'
                                ? 'Extra thickness & structure'
                                : 'Classic single-ply drape'}
                            </div>
                          </div>
                          {isSelected && (
                            <Check size={16} className="text-[#b8860b] shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-gray-50 border border-gray-100 text-xs text-gray-600">
                  <span className="flex items-center gap-2 font-semibold">
                    <Layers size={14} className="text-[#b8860b]" />
                    Layer Construction
                  </span>
                  <span className="font-bold text-gray-800">Standard Single Layer</span>
                </div>
              )}

              {/* STEP 4: Select Border Lace & Tassel Finish */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-800 flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#b8860b] text-white text-[11px] flex items-center justify-center font-bold">
                      {showLayerSelector ? '4' : '3'}
                    </span>
                    <Scissors size={14} className="text-[#b8860b]" />
                    Border Lace &amp; Tassel Finish
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {availableFinishes.map((finish) => {
                    const matched = layerVariants.find((v) => v.finish === finish);
                    const isSelected = activeVariant?.finish === finish;
                    return (
                      <button
                        key={finish}
                        type="button"
                        onClick={() => setSelectedFinish(finish)}
                        className={`p-4 rounded-xl border-2 text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
                          isSelected
                            ? 'border-[#b8860b] bg-[#fdfaf2] shadow-sm'
                            : 'border-gray-200 bg-white hover:border-gray-300'
                        }`}
                      >
                        <div>
                          <div className="text-sm font-bold text-gray-900">{finish}</div>
                          <div className="text-xs font-bold text-[#b8860b] mt-1">
                            ₹{(matched?.price || 0).toLocaleString('en-IN')}
                          </div>
                        </div>
                        {isSelected && (
                          <span className="w-5 h-5 rounded-full bg-[#b8860b] text-white flex items-center justify-center shrink-0">
                            <Check size={12} strokeWidth={3} />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quantity & Live Summary */}
              <div className="pt-4 border-t border-gray-100 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-gray-800 block mb-2">
                      Quantity
                    </label>
                    <div className="inline-flex items-center rounded-xl border border-gray-200 bg-gray-50 p-1">
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        className="w-9 h-9 rounded-lg flex items-center justify-center text-gray-700 hover:bg-white transition-colors cursor-pointer"
                        aria-label="Decrease quantity"
                      >
                        <Minus size={15} />
                      </button>
                      <input
                        type="number"
                        min={1}
                        value={quantity}
                        onChange={(e) => {
                          const val = parseInt(e.target.value, 10);
                          setQuantity(isNaN(val) || val < 1 ? 1 : val);
                        }}
                        className="w-16 text-center bg-transparent text-sm font-bold text-gray-900 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => q + 1)}
                        className="w-9 h-9 rounded-lg flex items-center justify-center text-gray-700 hover:bg-white transition-colors cursor-pointer"
                        aria-label="Increase quantity"
                      >
                        <Plus size={15} />
                      </button>
                    </div>
                  </div>

                  {/* Quick Bulk Presets */}
                  <div>
                    <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block mb-2">
                      Quick Presets
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {[1, 10, 25, 50, 100].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setQuantity(preset)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                            quantity === preset
                              ? 'bg-gray-900 text-white'
                              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Live Summary Bar */}
                <div className="p-4 rounded-2xl bg-[#fdfaf2] border border-[#dfad2d]/30 space-y-1.5">
                  <div className="text-xs font-bold text-[#b8860b] uppercase tracking-wider">
                    Configuration Summary
                  </div>
                  <p className="text-sm font-semibold text-gray-900">
                    Selected: {selectionSummary}
                  </p>
                  <p className="text-xs text-gray-600">
                    ₹{unitPrice.toLocaleString('en-IN')} × {quantity}{' '}
                    {quantity === 1 ? 'stole' : 'stoles'} ={' '}
                    <span className="font-bold text-gray-900">
                      ₹{totalPrice.toLocaleString('en-IN')}
                    </span>
                  </p>
                </div>

                {/* Primary Enquiry CTAs (Sashes Enquiry Model) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    disabled={!activeVariant?.inStock}
                    onClick={() => {
                      setEnquirySuccessRef(null);
                      setIsEnquiryModalOpen(true);
                    }}
                    className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-[#b8860b] to-[#dfad2d] text-white font-bold text-sm tracking-wide flex items-center justify-center gap-2.5 shadow-lg shadow-[#b8860b]/25 hover:brightness-105 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-50"
                  >
                    <Send size={17} />
                    Send Order Enquiry — ₹{totalPrice.toLocaleString('en-IN')}
                  </button>

                  <button
                    type="button"
                    onClick={handleWhatsAppEnquiry}
                    className="w-full py-4 px-6 rounded-2xl bg-[#25D366]/10 hover:bg-[#25D366]/20 border border-[#25D366]/30 text-[#128C7E] font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <MessageCircle size={18} />
                    Enquire on WhatsApp
                  </button>
                </div>

                {/* Trust Badges */}
                <div className="grid grid-cols-3 gap-2 pt-2 text-center">
                  <div className="p-2.5 rounded-xl bg-gray-50 flex flex-col items-center gap-1">
                    <ShieldCheck size={16} className="text-[#b8860b]" />
                    <span className="text-[11px] font-semibold text-gray-700">
                      Artisanal QC
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-gray-50 flex flex-col items-center gap-1">
                    <Truck size={16} className="text-[#b8860b]" />
                    <span className="text-[11px] font-semibold text-gray-700">
                      Pan-India Dispatch
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-gray-50 flex flex-col items-center gap-1">
                    <Award size={16} className="text-[#b8860b]" />
                    <span className="text-[11px] font-semibold text-gray-700">
                      Custom Embroidery
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ================= COMPARE ALL OPTIONS TABLE ================= */}
        <section className="mt-16 bg-white rounded-3xl p-5 sm:p-8 border border-gray-100 shadow-[0_12px_40px_rgba(0,0,0,0.04)]">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-2xl sm:text-3xl font-serif font-bold text-gray-900">
                Compare All Stole Options
              </h2>
              <p className="text-xs sm:text-sm text-gray-500 mt-1">
                View all {catalog.variants.length} fabric, size, layer, and border/tassel combinations at a glance. Click any row to load it into the configurator.
              </p>
            </div>

            {/* Fabric Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5 bg-gray-100 p-1 rounded-xl self-start">
              <button
                type="button"
                onClick={() => setCompareFilter('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  compareFilter === 'all'
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                All ({catalog.variants.length})
              </button>
              {FABRIC_ORDER.map((fId) => (
                <button
                  key={fId}
                  type="button"
                  onClick={() => setCompareFilter(fId)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    compareFilter === fId
                      ? 'bg-white text-[#b8860b] shadow-sm'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  {catalog.fabrics[fId].name}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-200 text-[11px] font-bold uppercase tracking-wider text-gray-500">
                  <th className="py-3.5 px-4">Fabric</th>
                  <th className="py-3.5 px-4">Size</th>
                  <th className="py-3.5 px-4">Layer</th>
                  <th className="py-3.5 px-4">Border Lace &amp; Tassel Finish</th>
                  <th className="py-3.5 px-4">Price (INR)</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {filteredCompareVariants.map((variant) => {
                  const isCurrent = activeVariant?.id === variant.id;
                  return (
                    <tr
                      key={variant.id}
                      className={`transition-colors ${
                        isCurrent ? 'bg-[#fdfaf2]' : 'hover:bg-gray-50/80'
                      }`}
                    >
                      <td className="py-3.5 px-4 font-bold text-gray-900 whitespace-nowrap">
                        {variant.fabricName}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs font-semibold text-gray-700 whitespace-nowrap">
                        {variant.size}
                      </td>
                      <td className="py-3.5 px-4 text-gray-600 whitespace-nowrap">
                        {variant.layer || (
                          <span className="text-xs text-gray-400">Standard Single Layer</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-gray-700">{variant.finish}</td>
                      <td className="py-3.5 px-4 font-serif font-bold text-base text-gray-900 whitespace-nowrap">
                        ₹{variant.price.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleSelectVariantFromTable(variant)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                            isCurrent
                              ? 'bg-[#b8860b] text-white shadow-sm'
                              : 'bg-gray-100 hover:bg-gray-900 hover:text-white text-gray-800'
                          }`}
                        >
                          {isCurrent ? 'Selected' : 'Select this option'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* ================= IMAGE ZOOM MODAL ================= */}
      {isZoomOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setIsZoomOpen(false)}
        >
          <button
            type="button"
            onClick={() => setIsZoomOpen(false)}
            className="absolute top-6 right-6 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
          >
            <X size={20} />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewImages[activeImageIdx] || '/hero-sash.jpg'}
            alt={activeFabric.name}
            className="max-h-[88vh] max-w-[92vw] rounded-2xl object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      {/* ================= ORDER ENQUIRY MODAL (Matches Sashes Flow) ================= */}
      {isEnquiryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl w-full max-w-lg p-6 sm:p-8 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setIsEnquiryModalOpen(false)}
              className="absolute top-5 right-5 w-9 h-9 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-500 cursor-pointer"
            >
              <X size={18} />
            </button>

            {enquirySuccessRef ? (
              <div className="text-center py-6 space-y-4">
                <div className="w-14 h-14 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                  <CheckCircle2 size={32} />
                </div>
                <h3 className="text-2xl font-serif font-bold text-gray-900">
                  Enquiry Sent to SashCraft!
                </h3>
                <p className="text-sm text-gray-600">
                  Reference ID:{' '}
                  <span className="font-mono font-bold text-gray-900">
                    {enquirySuccessRef}
                  </span>
                </p>
                <p className="text-xs text-gray-500 leading-relaxed">
                  Your stole specification has been logged in our admin dashboard. Our team will reach out shortly with mockups and dispatch details.
                </p>
                <div className="flex items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleWhatsAppEnquiry}
                    className="px-5 py-2.5 rounded-xl bg-[#25D366]/15 text-[#128C7E] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <MessageCircle size={15} />
                    Also Share on WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEnquiryModalOpen(false)}
                    className="px-6 py-2.5 rounded-xl bg-gray-900 text-white text-xs font-bold cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitEnquiry} className="space-y-4">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#b8860b]">
                    Official Quote &amp; Order Request
                  </span>
                  <h3 className="text-2xl font-serif font-bold text-gray-900 mt-0.5">
                    Send Stole Enquiry
                  </h3>
                  <div className="mt-2.5 p-3.5 rounded-xl bg-[#fdfaf2] border border-[#dfad2d]/30 text-xs text-gray-700 space-y-1">
                    <div className="font-bold text-gray-900">{selectionSummary}</div>
                    <div>
                      Qty: <span className="font-bold">{quantity}</span> × ₹
                      {unitPrice.toLocaleString('en-IN')} ={' '}
                      <span className="font-bold text-[#b8860b]">
                        ₹{totalPrice.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-gray-700 block mb-1">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={enquiryForm.fullName}
                      onChange={(e) =>
                        setEnquiryForm({ ...enquiryForm, fullName: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#b8860b]"
                      placeholder="Your name"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-700 block mb-1">
                      Phone / WhatsApp *
                    </label>
                    <input
                      type="tel"
                      required
                      value={enquiryForm.phone}
                      onChange={(e) =>
                        setEnquiryForm({ ...enquiryForm, phone: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#b8860b]"
                      placeholder="+91 98765 43210"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-gray-700 block mb-1">
                      Email *
                    </label>
                    <input
                      type="email"
                      required
                      value={enquiryForm.email}
                      onChange={(e) =>
                        setEnquiryForm({ ...enquiryForm, email: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#b8860b]"
                      placeholder="you@example.com"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-700 flex items-center gap-1 mb-1">
                      <Calendar size={12} className="text-[#b8860b]" />
                      Event / Dispatch Date
                    </label>
                    <input
                      type="date"
                      value={enquiryForm.eventDate}
                      onChange={(e) =>
                        setEnquiryForm({ ...enquiryForm, eventDate: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#b8860b]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-gray-700 flex items-center gap-1 mb-1">
                      <Building size={12} className="text-[#b8860b]" />
                      Institution / Organization
                    </label>
                    <input
                      type="text"
                      value={enquiryForm.organization}
                      onChange={(e) =>
                        setEnquiryForm({ ...enquiryForm, organization: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#b8860b]"
                      placeholder="University / Pageant / Club"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-700 flex items-center gap-1 mb-1">
                      <MapPin size={12} className="text-[#b8860b]" />
                      Delivery Address
                    </label>
                    <input
                      type="text"
                      value={enquiryForm.address}
                      onChange={(e) =>
                        setEnquiryForm({ ...enquiryForm, address: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#b8860b]"
                      placeholder="City, State, Pincode"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-gray-700 block mb-1">
                    Embroidery / Color / Custom Notes
                  </label>
                  <textarea
                    rows={2}
                    value={enquiryForm.notes}
                    onChange={(e) =>
                      setEnquiryForm({ ...enquiryForm, notes: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#b8860b]"
                    placeholder="Preferred stole color, text/logo embroidery details..."
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmittingEnquiry}
                  className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#b8860b] to-[#dfad2d] text-white font-bold text-sm shadow-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Send size={16} />
                  {isSubmittingEnquiry ? 'Submitting Enquiry...' : 'Submit Official Enquiry'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
