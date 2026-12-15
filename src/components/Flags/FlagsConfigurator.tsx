'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import {
  ChevronRight,
  Check,
  CheckCircle2,
  Send,
  MessageCircle,
  Flag,
  Ruler,
  Printer,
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
  SlidersHorizontal,
} from 'lucide-react';
import {
  FlagFabricId,
  FlagsCatalogConfig,
  FlagVariant,
} from '@/data/flagsData';
import {
  fetchFlagsCatalog,
  getLocalFlagsCatalog,
  subscribeToFlagsCatalog,
} from '@/utils/flagsPricing';
import { getWhatsAppSupportUrl } from '@/utils/contact';
import { supabase } from '@/utils/supabase/client';
import { getCachedUserProfile, getUserProfile } from '@/utils/userProfile';

interface FlagsConfiguratorProps {
  initialCatalog: FlagsCatalogConfig;
}

const FABRIC_ORDER: FlagFabricId[] = ['satin', 'heavy', 'umbrella'];

export default function FlagsConfigurator({ initialCatalog }: FlagsConfiguratorProps) {
  const [catalog, setCatalog] = useState<FlagsCatalogConfig>(initialCatalog);
  const configuratorRef = useRef<HTMLDivElement | null>(null);

  // Standard selection state
  const [selectedFabricId, setSelectedFabricId] = useState<FlagFabricId>('heavy');
  const [selectedSize, setSelectedSize] = useState<string>('24" x 36"');
  const [selectedPrintSide, setSelectedPrintSide] = useState<
    'Single Side Print' | 'Double Side Print'
  >('Single Side Print');
  const [quantity, setQuantity] = useState<number>(1);

  // Custom Size Flag state
  const [isCustomSize, setIsCustomSize] = useState<boolean>(false);
  const [customWidth, setCustomWidth] = useState<string>('48');
  const [customHeight, setCustomHeight] = useState<string>('72');
  const [customUnit, setCustomUnit] = useState<'inches' | 'feet'>('inches');
  const [customPrintSide, setCustomPrintSide] = useState<
    'Single Side Print' | 'Double Side Print'
  >('Single Side Print');

  // Gallery, filter & modals
  const [activeImageIdx, setActiveImageIdx] = useState<number>(0);
  const [isZoomOpen, setIsZoomOpen] = useState<boolean>(false);
  const [compareFilter, setCompareFilter] = useState<'all' | FlagFabricId>('all');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Enquiry Modal state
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

  useEffect(() => {
    const local = getLocalFlagsCatalog();
    if (
      local?.lastUpdated &&
      (!initialCatalog?.lastUpdated || local.lastUpdated > initialCatalog.lastUpdated)
    ) {
      setCatalog(local);
    }

    fetchFlagsCatalog().then((live) => {
      if (live) setCatalog(live);
    });

    const unsub = subscribeToFlagsCatalog((updated) => {
      setCatalog(updated);
    });

    // Deep-link support (?fabric=...&variant=...)
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const variantParam = params.get('variant');
      const fabricParam = params.get('fabric') as FlagFabricId | null;

      if (variantParam) {
        const found = (local?.variants || initialCatalog.variants).find(
          (v) => v.id === variantParam
        );
        if (found) {
          setIsCustomSize(false);
          setSelectedFabricId(found.fabricId);
          setSelectedSize(found.size);
          setSelectedPrintSide(found.printSide);
        }
      } else if (fabricParam && FABRIC_ORDER.includes(fabricParam)) {
        const firstForFabric = (local?.variants || initialCatalog.variants).find(
          (v) => v.fabricId === fabricParam
        );
        if (firstForFabric) {
          setSelectedFabricId(firstForFabric.fabricId);
          setSelectedSize(firstForFabric.size);
          setSelectedPrintSide(firstForFabric.printSide);
        }
      }
    }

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

    return () => unsub();
  }, [initialCatalog]);

  // Derived valid options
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

  const availablePrintSides = useMemo(
    () => Array.from(new Set(sizeVariants.map((v) => v.printSide))),
    [sizeVariants]
  );

  const activeVariant: FlagVariant = useMemo(() => {
    const exact = sizeVariants.find((v) => v.printSide === selectedPrintSide);
    if (exact) return exact;
    return sizeVariants[0] || fabricVariants[0] || catalog.variants[0];
  }, [sizeVariants, selectedPrintSide, fabricVariants, catalog.variants]);

  const activeFabric = catalog.fabrics[selectedFabricId] || catalog.fabrics.heavy;

  const previewImages = useMemo(() => {
    if (!isCustomSize && activeVariant?.images && activeVariant.images.length > 0) {
      return activeVariant.images;
    }
    return activeFabric.images;
  }, [isCustomSize, activeVariant, activeFabric]);

  useEffect(() => {
    if (activeImageIdx >= previewImages.length) {
      setActiveImageIdx(0);
    }
  }, [previewImages.length, activeImageIdx]);

  useEffect(() => {
    if (typeof window !== 'undefined' && activeVariant?.id) {
      const url = new URL(window.location.href);
      url.searchParams.set('fabric', selectedFabricId);
      if (!isCustomSize) {
        url.searchParams.set('variant', activeVariant.id);
      } else {
        url.searchParams.delete('variant');
      }
      window.history.replaceState({}, '', url.toString());
    }
  }, [selectedFabricId, activeVariant?.id, isCustomSize]);

  // Cascade handlers
  const handleSelectFabric = (fabricId: FlagFabricId) => {
    setSelectedFabricId(fabricId);
    setActiveImageIdx(0);

    const nextFabricVars = catalog.variants.filter((v) => v.fabricId === fabricId);
    const nextSizes = Array.from(new Set(nextFabricVars.map((v) => v.size)));
    const nextSize = nextSizes.includes(selectedSize) ? selectedSize : nextSizes[0];
    setSelectedSize(nextSize);

    const nextSizeVars = nextFabricVars.filter((v) => v.size === nextSize);
    const nextPrints = Array.from(new Set(nextSizeVars.map((v) => v.printSide)));
    const nextPrint = nextPrints.includes(selectedPrintSide)
      ? selectedPrintSide
      : nextPrints[0];
    setSelectedPrintSide(nextPrint);
  };

  const handleSelectSize = (size: string) => {
    setIsCustomSize(false);
    setSelectedSize(size);
    const nextSizeVars = fabricVariants.filter((v) => v.size === size);
    const nextPrints = Array.from(new Set(nextSizeVars.map((v) => v.printSide)));
    const nextPrint = nextPrints.includes(selectedPrintSide)
      ? selectedPrintSide
      : nextPrints[0];
    setSelectedPrintSide(nextPrint);
  };

  const handleSelectVariantFromTable = (variant: FlagVariant) => {
    setIsCustomSize(false);
    setSelectedFabricId(variant.fabricId);
    setSelectedSize(variant.size);
    setSelectedPrintSide(variant.printSide);
    setActiveImageIdx(0);
    configuratorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    showToast(`Loaded ${variant.fabricName} (${variant.size}) into configurator`);
  };

  const unitPrice = isCustomSize ? 0 : activeVariant?.price || 0;
  const totalPrice = unitPrice * quantity;
  const customSizeLabel = `${customWidth || '?'} × ${customHeight || '?'} ${customUnit}`;

  const activeDimensionsDisplay = isCustomSize
    ? `Custom: ${customSizeLabel}`
    : activeVariant?.size;
  const activePrintDisplay = isCustomSize
    ? customPrintSide
    : activeVariant?.printSide;

  const selectionSummary = `${activeFabric.name} • ${activeDimensionsDisplay} • ${activePrintDisplay}`;

  const handleWhatsAppEnquiry = () => {
    const msg = isCustomSize
      ? `*Custom Size Flag Quote Request - SashCraft*\n\n` +
        `*Category:* Flags (Custom Size)\n` +
        `*Preferred Fabric:* ${activeFabric.name}\n` +
        `*Custom Dimensions:* ${customSizeLabel}\n` +
        `*Print Side:* ${customPrintSide}\n` +
        `*Quantity:* ${quantity} units\n` +
        (enquiryForm.fullName ? `*Name:* ${enquiryForm.fullName}\n` : '') +
        (enquiryForm.organization ? `*Organization:* ${enquiryForm.organization}\n` : '') +
        (enquiryForm.notes ? `*Notes:* ${enquiryForm.notes}\n` : '') +
        `\nPlease share a custom quote and dispatch timeline.`
      : `*New Flag Enquiry - SashCraft*\n\n` +
        `*Category:* Flags\n` +
        `*Fabric:* ${activeFabric.name}\n` +
        `*Size:* ${activeVariant.size}\n` +
        `*Print Side:* ${activeVariant.printSide}\n` +
        `*Quantity:* ${quantity} units\n` +
        `*Unit Price:* ₹${unitPrice.toLocaleString('en-IN')}\n` +
        `*Total Estimate:* ₹${totalPrice.toLocaleString('en-IN')}\n` +
        (enquiryForm.fullName ? `*Name:* ${enquiryForm.fullName}\n` : '') +
        (enquiryForm.address ? `*Delivery Address:* ${enquiryForm.address}\n` : '') +
        (enquiryForm.organization ? `*Organization:* ${enquiryForm.organization}\n` : '') +
        (enquiryForm.eventDate ? `*Event Date:* ${enquiryForm.eventDate}\n` : '') +
        (enquiryForm.notes ? `*Notes:* ${enquiryForm.notes}\n` : '') +
        `\nPlease confirm availability and dispatch schedule.`;

    window.open(getWhatsAppSupportUrl(msg), '_blank', 'noopener,noreferrer');
  };

  const handleSubmitEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmittingEnquiry(true);

    const refCode = `SC-${Math.floor(100000 + Math.random() * 900000)}`;
    const nowIso = new Date().toISOString();

    const payload = {
      reference_id: refCode,
      product_name: isCustomSize
        ? `Custom Size Flag - ${activeFabric.name}`
        : activeFabric.name,
      variant: `${activeDimensionsDisplay} | ${activePrintDisplay}`,
      color: activeFabric.shortName,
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
        {/* Breadcrumb */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <nav className="flex items-center gap-2 text-xs sm:text-sm text-gray-500 font-medium">
            <Link href="/" className="hover:text-[#b8860b] transition-colors">
              Home
            </Link>
            <ChevronRight size={14} className="text-gray-400" />
            <span className="text-gray-400">Categories</span>
            <ChevronRight size={14} className="text-gray-400" />
            <span className="text-[#b8860b] font-semibold">Flags</span>
          </nav>
        </div>

        {/* Page Header */}
        <div className="mb-10 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#fdfaf2] border border-[#dfad2d]/30 text-[#b8860b] text-[11px] font-bold tracking-widest uppercase mb-3">
            <Flag size={13} />
            Interactive Flag Configurator
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-serif font-bold text-gray-900 tracking-tight">
            Custom Ceremonial &amp; Promotional Flags
          </h1>
          <p className="text-gray-600 text-sm sm:text-base mt-3 leading-relaxed">
            Pick your flag fabric, standard dimensions, and print side for instant INR pricing—or configure any custom size flag for a tailored quote.
          </p>
        </div>

        {/* ================= SPLIT CONFIGURATOR ================= */}
        <div
          id="flags-configurator"
          ref={configuratorRef}
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start"
        >
          {/* LEFT COLUMN: Sticky Preview */}
          <div className="lg:col-span-5 lg:sticky lg:top-28 space-y-5">
            <div className="bg-white rounded-3xl p-4 sm:p-5 border border-gray-100 shadow-[0_12px_40px_rgba(0,0,0,0.05)]">
              <div
                onClick={() => setIsZoomOpen(true)}
                className="relative aspect-[4/5] w-full rounded-2xl overflow-hidden bg-[#f8f6f1] border border-gray-100 cursor-zoom-in group"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewImages[activeImageIdx] || '/hero-sash.jpg'}
                  alt={activeFabric.name}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />

                {/* Top-Left Fabric Badges */}
                <div className="absolute top-3.5 left-3.5 flex flex-wrap gap-2">
                  <span className="px-3 py-1.5 rounded-full bg-white/90 backdrop-blur-md text-gray-900 text-xs font-bold shadow-sm border border-black/5">
                    {activeFabric.shortName}
                  </span>
                  <span className="px-3 py-1.5 rounded-full bg-[#b8860b]/95 text-white text-xs font-bold shadow-sm">
                    {activeFabric.badge}
                  </span>
                </div>

                {/* Top-Right Zoom Hint */}
                <div className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-white/85 backdrop-blur-md flex items-center justify-center text-gray-700 shadow-sm opacity-80 group-hover:opacity-100 transition-opacity">
                  <Maximize2 size={15} />
                </div>

                {/* Bottom Dynamic Badge: Dimensions & Print Type */}
                <div className="absolute inset-x-3.5 bottom-3.5 bg-gray-950/80 backdrop-blur-md text-white rounded-2xl p-3.5 border border-white/10">
                  <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-wider text-[#dfad2d] font-bold">
                    <span>{activeDimensionsDisplay}</span>
                    <span>{isCustomSize ? 'Custom Quote' : 'Ready Specs'}</span>
                  </div>
                  <div className="text-sm font-semibold mt-0.5 truncate">
                    {activePrintDisplay}
                  </div>
                </div>
              </div>

              {/* Thumbnail Strip */}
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

            {/* Fabric Description Card */}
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
                {!isCustomSize && (
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                      activeVariant?.inStock
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-red-50 text-red-700 border border-red-200'
                    }`}
                  >
                    {activeVariant?.inStock ? 'In Stock' : 'Out of Stock'}
                  </span>
                )}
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
              {/* Live Price Header */}
              <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-gray-100">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                    {isCustomSize ? 'Custom Size Pricing' : 'Configured Unit Price'}
                  </span>
                  <div className="flex items-baseline gap-2.5 mt-1">
                    {isCustomSize ? (
                      <span className="text-2xl sm:text-3xl font-serif font-bold text-[#b8860b]">
                        Custom Quote on Request
                      </span>
                    ) : (
                      <>
                        <span className="text-3xl sm:text-4xl font-serif font-bold text-gray-900">
                          ₹{unitPrice.toLocaleString('en-IN')}
                        </span>
                        <span className="text-xs font-medium text-gray-500">
                          per flag
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {!isCustomSize && (
                  <div className="text-right">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#b8860b] block">
                      Total ({quantity} {quantity === 1 ? 'flag' : 'flags'})
                    </span>
                    <span className="text-2xl font-bold text-gray-900 font-serif">
                      ₹{totalPrice.toLocaleString('en-IN')}
                    </span>
                  </div>
                )}
              </div>

              {/* STEP 1: Select Fabric */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-800 flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#b8860b] text-white text-[11px] flex items-center justify-center font-bold">
                      1
                    </span>
                    Select Flag Fabric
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
                            {fInfo.shortName}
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

              {/* STEP 2: Select Size + Custom Size Option */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-800 flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#b8860b] text-white text-[11px] flex items-center justify-center font-bold">
                      2
                    </span>
                    <Ruler size={14} className="text-[#b8860b]" />
                    Select Flag Size
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsCustomSize((c) => !c)}
                    className="text-xs font-bold text-[#b8860b] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <SlidersHorizontal size={12} />
                    {isCustomSize ? 'Back to Standard Sizes' : 'Need a Custom Size?'}
                  </button>
                </div>

                <div className="flex flex-wrap gap-3">
                  {availableSizes.map((size) => {
                    const isSelected = !isCustomSize && selectedSize === size;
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

                  {/* Custom Size Pill */}
                  <button
                    type="button"
                    onClick={() => setIsCustomSize(true)}
                    className={`px-5 py-3 rounded-xl border-2 text-sm font-bold transition-all cursor-pointer flex items-center gap-2 ${
                      isCustomSize
                        ? 'border-[#b8860b] bg-[#fdfaf2] text-[#b8860b] shadow-sm'
                        : 'border-dashed border-gray-300 bg-gray-50/70 text-gray-700 hover:border-[#b8860b]'
                    }`}
                  >
                    <SlidersHorizontal size={14} />
                    <span>Custom Size</span>
                    {isCustomSize && <Check size={15} className="text-[#b8860b]" />}
                  </button>
                </div>

                {/* Custom Size Input Panel */}
                {isCustomSize && (
                  <div className="mt-3 p-4 sm:p-5 rounded-2xl bg-[#fdfaf2] border border-[#dfad2d]/40 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#b8860b]">
                        Enter Your Custom Dimensions
                      </span>
                      <div className="inline-flex rounded-lg bg-white border border-gray-200 p-0.5 text-xs">
                        {(['inches', 'feet'] as const).map((unit) => (
                          <button
                            key={unit}
                            type="button"
                            onClick={() => setCustomUnit(unit)}
                            className={`px-2.5 py-1 rounded-md font-bold capitalize cursor-pointer ${
                              customUnit === unit
                                ? 'bg-[#b8860b] text-white'
                                : 'text-gray-600'
                            }`}
                          >
                            {unit}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] font-semibold text-gray-700 block mb-1">
                          Width ({customUnit})
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={customWidth}
                          onChange={(e) => setCustomWidth(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 text-sm font-bold focus:outline-none focus:border-[#b8860b]"
                          placeholder="e.g. 48"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-gray-700 block mb-1">
                          Height ({customUnit})
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={customHeight}
                          onChange={(e) => setCustomHeight(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 text-sm font-bold focus:outline-none focus:border-[#b8860b]"
                          placeholder="e.g. 72"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* STEP 3: Select Print Side */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-800 flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#b8860b] text-white text-[11px] flex items-center justify-center font-bold">
                      3
                    </span>
                    <Printer size={14} className="text-[#b8860b]" />
                    Select Print Side
                  </label>
                  <span className="text-xs font-semibold text-gray-500">
                    {isCustomSize
                      ? 'Choose Single or Double Side'
                      : availablePrintSides.length === 1
                      ? 'Single Side Only for this fabric'
                      : 'Both sides available'}
                  </span>
                </div>

                {isCustomSize ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {(['Single Side Print', 'Double Side Print'] as const).map((side) => {
                      const isSelected = customPrintSide === side;
                      return (
                        <button
                          key={side}
                          type="button"
                          onClick={() => setCustomPrintSide(side)}
                          className={`p-4 rounded-xl border-2 text-left transition-all cursor-pointer flex items-center justify-between ${
                            isSelected
                              ? 'border-[#b8860b] bg-[#fdfaf2] shadow-sm'
                              : 'border-gray-200 bg-white hover:border-gray-300'
                          }`}
                        >
                          <div>
                            <div className="text-sm font-bold text-gray-900">{side}</div>
                            <div className="text-[11px] text-gray-500 mt-0.5">
                              {side === 'Double Side Print'
                                ? 'Front & back artwork'
                                : 'Vibrant front-face print'}
                            </div>
                          </div>
                          {isSelected && <Check size={16} className="text-[#b8860b]" />}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {availablePrintSides.map((side) => {
                      const matched = sizeVariants.find((v) => v.printSide === side);
                      const isSelected = activeVariant?.printSide === side;
                      return (
                        <button
                          key={side}
                          type="button"
                          onClick={() => setSelectedPrintSide(side)}
                          className={`p-4 rounded-xl border-2 text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
                            isSelected
                              ? 'border-[#b8860b] bg-[#fdfaf2] shadow-sm'
                              : 'border-gray-200 bg-white hover:border-gray-300'
                          }`}
                        >
                          <div>
                            <div className="text-sm font-bold text-gray-900">{side}</div>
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
                )}
              </div>

              {/* Quantity & Summary */}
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
                  {isCustomSize ? (
                    <p className="text-xs text-gray-600">
                      Quantity: <span className="font-bold text-gray-900">{quantity}</span>{' '}
                      • Custom quote will be shared based on your dimensions.
                    </p>
                  ) : (
                    <p className="text-xs text-gray-600">
                      ₹{unitPrice.toLocaleString('en-IN')} × {quantity}{' '}
                      {quantity === 1 ? 'flag' : 'flags'} ={' '}
                      <span className="font-bold text-gray-900">
                        ₹{totalPrice.toLocaleString('en-IN')}
                      </span>
                    </p>
                  )}
                </div>

                {/* Primary CTAs (Enquiry Model) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    disabled={!isCustomSize && !activeVariant?.inStock}
                    onClick={() => {
                      setEnquirySuccessRef(null);
                      setIsEnquiryModalOpen(true);
                    }}
                    className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-[#b8860b] to-[#dfad2d] text-white font-bold text-sm tracking-wide flex items-center justify-center gap-2.5 shadow-lg shadow-[#b8860b]/25 hover:brightness-105 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-50"
                  >
                    <Send size={17} />
                    {isCustomSize
                      ? 'Get Custom Quote / Enquire'
                      : `Send Order Enquiry — ₹${totalPrice.toLocaleString('en-IN')}`}
                  </button>

                  <button
                    type="button"
                    onClick={handleWhatsAppEnquiry}
                    className="w-full py-4 px-6 rounded-2xl bg-[#25D366]/10 hover:bg-[#25D366]/20 border border-[#25D366]/30 text-[#128C7E] font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <MessageCircle size={18} />
                    {isCustomSize ? 'Order Custom Size on WhatsApp' : 'Enquire on WhatsApp'}
                  </button>
                </div>

                {/* Trust Badges */}
                <div className="grid grid-cols-3 gap-2 pt-2 text-center">
                  <div className="p-2.5 rounded-xl bg-gray-50 flex flex-col items-center gap-1">
                    <ShieldCheck size={16} className="text-[#b8860b]" />
                    <span className="text-[11px] font-semibold text-gray-700">
                      Colorfast Print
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
                      Any Custom Size
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ================= COMPARE ALL FLAG OPTIONS TABLE ================= */}
        <section className="mt-16 bg-white rounded-3xl p-5 sm:p-8 border border-gray-100 shadow-[0_12px_40px_rgba(0,0,0,0.04)]">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-2xl sm:text-3xl font-serif font-bold text-gray-900">
                Compare All Flag Options
              </h2>
              <p className="text-xs sm:text-sm text-gray-500 mt-1">
                View all {catalog.variants.length} standard fabric, size, and print side options at a glance. Click &ldquo;Select&rdquo; to auto-fill the configurator.
              </p>
            </div>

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
                  {catalog.fabrics[fId].shortName}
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
                  <th className="py-3.5 px-4">Print Side</th>
                  <th className="py-3.5 px-4">Price (INR)</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {filteredCompareVariants.map((variant) => {
                  const isCurrent = !isCustomSize && activeVariant?.id === variant.id;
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
                      <td className="py-3.5 px-4 text-gray-700 whitespace-nowrap">
                        {variant.printSide}
                      </td>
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
                          {isCurrent ? 'Selected' : 'Select'}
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

      {/* ================= ORDER ENQUIRY MODAL ================= */}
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
                  Flag Enquiry Sent to SashCraft!
                </h3>
                <p className="text-sm text-gray-600">
                  Reference ID:{' '}
                  <span className="font-mono font-bold text-gray-900">
                    {enquirySuccessRef}
                  </span>
                </p>
                <p className="text-xs text-gray-500 leading-relaxed">
                  Your flag specifications have been logged in our admin dashboard. Our team will reach out shortly with mockups and dispatch details.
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
                    {isCustomSize ? 'Custom Size Quote Request' : 'Official Flag Order Enquiry'}
                  </span>
                  <h3 className="text-2xl font-serif font-bold text-gray-900 mt-0.5">
                    Send Flag Enquiry
                  </h3>
                  <div className="mt-2.5 p-3.5 rounded-xl bg-[#fdfaf2] border border-[#dfad2d]/30 text-xs text-gray-700 space-y-1">
                    <div className="font-bold text-gray-900">{selectionSummary}</div>
                    <div>
                      Qty: <span className="font-bold">{quantity}</span>{' '}
                      {isCustomSize ? (
                        <span className="font-semibold text-[#b8860b]">• Custom Quote</span>
                      ) : (
                        <>
                          × ₹{unitPrice.toLocaleString('en-IN')} ={' '}
                          <span className="font-bold text-[#b8860b]">
                            ₹{totalPrice.toLocaleString('en-IN')}
                          </span>
                        </>
                      )}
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
                      Organization / Event
                    </label>
                    <input
                      type="text"
                      value={enquiryForm.organization}
                      onChange={(e) =>
                        setEnquiryForm({ ...enquiryForm, organization: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#b8860b]"
                      placeholder="Institution / Company"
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
                    Artwork / Logo / Custom Notes
                  </label>
                  <textarea
                    rows={2}
                    value={enquiryForm.notes}
                    onChange={(e) =>
                      setEnquiryForm({ ...enquiryForm, notes: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#b8860b]"
                    placeholder="Flag artwork, pole sleeve/grommet preference, color notes..."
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
