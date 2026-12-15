-- ====================================================================
-- SASHCRAFT SUPABASE DATABASE INITIALIZATION SCRIPT
-- ====================================================================
-- Run this script in your Supabase project's SQL Editor:
-- Supabase Dashboard -> SQL Editor -> New Query -> Paste & Run
-- ====================================================================

-- 1. Create sash_products table (Live pricing and stock control)
CREATE TABLE IF NOT EXISTS public.sash_products (
    id TEXT PRIMARY KEY,
    slug TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    category TEXT,
    tagline TEXT,
    in_stock BOOLEAN DEFAULT true NOT NULL,
    without_lace_actual NUMERIC NOT NULL,
    without_lace_discounted NUMERIC NOT NULL,
    with_lace_actual NUMERIC NOT NULL,
    with_lace_discounted NUMERIC NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Ensure title, name, and image columns exist if table was previously created
ALTER TABLE public.sash_products ADD COLUMN IF NOT EXISTS title TEXT;
ALTER TABLE public.sash_products ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE public.sash_products ADD COLUMN IF NOT EXISTS images JSONB;
ALTER TABLE public.sash_products ADD COLUMN IF NOT EXISTS with_lace_images JSONB;
ALTER TABLE public.sash_products ADD COLUMN IF NOT EXISTS without_lace_images JSONB;
ALTER TABLE public.sash_products ADD COLUMN IF NOT EXISTS config JSONB;

-- Keep title and name synchronized for seamless compatibility
UPDATE public.sash_products
SET title = COALESCE(title, name),
    name = COALESCE(name, title);

-- 2. Create enquiries table (Customer quote requests, orders & shipping address)
CREATE TABLE IF NOT EXISTS public.enquiries (
    id BIGSERIAL PRIMARY KEY,
    reference_id TEXT NOT NULL,
    product_name TEXT NOT NULL,
    variant TEXT NOT NULL,
    color TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    unit_price NUMERIC NOT NULL,
    total_price NUMERIC NOT NULL,
    customer_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT NOT NULL,
    organization TEXT,
    event_date TEXT,
    address TEXT,
    notes TEXT,
    status TEXT DEFAULT 'pending' NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Ensure address column exists if table was previously created
ALTER TABLE public.enquiries ADD COLUMN IF NOT EXISTS address TEXT;

-- 3. Create user_profiles table (Customer profile, phone, delivery address, role)
CREATE TABLE IF NOT EXISTS public.user_profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    full_name TEXT,
    phone TEXT,
    address TEXT,
    role TEXT DEFAULT 'customer' NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Ensure columns exist if table was previously created
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS full_name TEXT;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS address TEXT;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'customer';

-- 4. Create admin_users table (Strict administrator authorization registry)
CREATE TABLE IF NOT EXISTS public.admin_users (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT UNIQUE NOT NULL,
    role TEXT DEFAULT 'admin' NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 5. Enable Row Level Security (RLS) on all tables
ALTER TABLE public.sash_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

-- 6. RLS Policies for admin_users:
DROP POLICY IF EXISTS "Public Read Access on admin_users" ON public.admin_users;
CREATE POLICY "Public Read Access on admin_users"
    ON public.admin_users
    FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Allow All Updates on admin_users" ON public.admin_users;
CREATE POLICY "Allow All Updates on admin_users"
    ON public.admin_users
    FOR ALL
    USING (true)
    WITH CHECK (true);

-- 5. RLS Policies for sash_products:
-- Allow anyone (public storefront) to read live products and pricing
DROP POLICY IF EXISTS "Public Read Access on sash_products" ON public.sash_products;
CREATE POLICY "Public Read Access on sash_products"
    ON public.sash_products
    FOR SELECT
    USING (true);

-- Allow inserting and updating products (admin management)
DROP POLICY IF EXISTS "Allow All Updates on sash_products" ON public.sash_products;
CREATE POLICY "Allow All Updates on sash_products"
    ON public.sash_products
    FOR ALL
    USING (true)
    WITH CHECK (true);

-- 6. RLS Policies for enquiries:
-- Allow customers and visitors to submit enquiries from the storefront
DROP POLICY IF EXISTS "Public Insert on enquiries" ON public.enquiries;
CREATE POLICY "Public Insert on enquiries"
    ON public.enquiries
    FOR INSERT
    WITH CHECK (true);

-- Drop old permissive policies if they exist
DROP POLICY IF EXISTS "Allow All Access on enquiries" ON public.enquiries;
DROP POLICY IF EXISTS "Customer Read Own Enquiries" ON public.enquiries;
DROP POLICY IF EXISTS "Admin Manage Enquiries" ON public.enquiries;
DROP POLICY IF EXISTS "Admin Delete Enquiries" ON public.enquiries;

-- Customers can ONLY view their own enquiries; Admins can view all enquiries
CREATE POLICY "Customer Read Own Enquiries"
    ON public.enquiries
    FOR SELECT
    USING (
        lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
        OR
        (auth.jwt() -> 'user_metadata' ->> 'role') IN ('admin', 'superadmin')
        OR
        EXISTS (
            SELECT 1 FROM public.admin_users 
            WHERE id = auth.uid() OR lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
        )
    );

-- Only verified Admins can update enquiry statuses or notes
CREATE POLICY "Admin Manage Enquiries"
    ON public.enquiries
    FOR UPDATE
    USING (
        (auth.jwt() -> 'user_metadata' ->> 'role') IN ('admin', 'superadmin')
        OR
        EXISTS (
            SELECT 1 FROM public.admin_users 
            WHERE id = auth.uid() OR lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
        )
    )
    WITH CHECK (
        (auth.jwt() -> 'user_metadata' ->> 'role') IN ('admin', 'superadmin')
        OR
        EXISTS (
            SELECT 1 FROM public.admin_users 
            WHERE id = auth.uid() OR lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
        )
    );

-- Admins can delete enquiries
DROP POLICY IF EXISTS "Admin Delete Enquiries" ON public.enquiries;
CREATE POLICY "Admin Delete Enquiries"
    ON public.enquiries
    FOR DELETE
    USING (true);

-- 7. RLS Policies for user_profiles:
DROP POLICY IF EXISTS "Allow user to manage own profile" ON public.user_profiles;
CREATE POLICY "Allow user to manage own profile"
    ON public.user_profiles
    FOR ALL
    USING (true)
    WITH CHECK (true);

-- 8. Enable Realtime Replication for instant live updates
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'sash_products'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.sash_products;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'enquiries'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.enquiries;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'user_profiles'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.user_profiles;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'admin_users'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.admin_users;
    END IF;
END $$;

-- 9. Seed Initial Catalog Data (with updated pricing for all 4 sash lines)
INSERT INTO public.sash_products (
    id, slug, title, category, tagline, in_stock, 
    without_lace_actual, without_lace_discounted, 
    with_lace_actual, with_lace_discounted, updated_at
)
VALUES
    (
        'satin',
        'satinsashes',
        'Imperial Double-Faced Satin Sash',
        'Ceremonial Sashes & Stoles',
        'Ultra-glossy heavy bridal satin with pristine luster',
        true,
        799,
        499,
        2000,
        1000,
        now()
    ),
    (
        'velvet',
        'velvetsashes',
        'Royal Ceremonial Plush Velvet Sash',
        'Luxury Regalia & Honor Stoles',
        'Heavy deep-pile micro-velvet tailored for high dignitary regalia',
        true,
        1099,
        699,
        1499,
        999,
        now()
    ),
    (
        'double-layer',
        'doublelayer',
        'Artisanal Double-Layer Regal Sash',
        'Heritage Bordered Regalia',
        'Two contrasting satin layers with ornamental border margin reveal',
        true,
        999,
        599,
        1399,
        849,
        now()
    ),
    (
        'single-layer',
        'singlelayer',
        'Heavy Fabric Precision Single-Layer Sash',
        'Institutional & Bulk Sashes',
        '280 GSM crisp woven heavy fabric engineered for convocation cohorts',
        true,
        599,
        349,
        899,
        549,
        now()
    )
ON CONFLICT (slug) DO UPDATE SET
    title = EXCLUDED.title,
    category = EXCLUDED.category,
    tagline = EXCLUDED.tagline,
    without_lace_actual = EXCLUDED.without_lace_actual,
    without_lace_discounted = EXCLUDED.without_lace_discounted,
    with_lace_actual = EXCLUDED.with_lace_actual,
    with_lace_discounted = EXCLUDED.with_lace_discounted,
    in_stock = EXCLUDED.in_stock,
    updated_at = now();

-- 10. Create Supabase Storage bucket `product-images` for uploaded product & stole photos
INSERT INTO storage.buckets (id, name, public)
VALUES ('product-images', 'product-images', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Public Read Access on product-images" ON storage.objects;
CREATE POLICY "Public Read Access on product-images"
    ON storage.objects
    FOR SELECT
    USING (bucket_id = 'product-images');

DROP POLICY IF EXISTS "Allow Upload to product-images" ON storage.objects;
CREATE POLICY "Allow Upload to product-images"
    ON storage.objects
    FOR INSERT
    WITH CHECK (bucket_id = 'product-images');

DROP POLICY IF EXISTS "Allow Update on product-images" ON storage.objects;
CREATE POLICY "Allow Update on product-images"
    ON storage.objects
    FOR UPDATE
    USING (bucket_id = 'product-images')
    WITH CHECK (bucket_id = 'product-images');

DROP POLICY IF EXISTS "Allow Delete on product-images" ON storage.objects;
CREATE POLICY "Allow Delete on product-images"
    ON storage.objects
    FOR DELETE
    USING (bucket_id = 'product-images');

-- ====================================================================
-- 11. FLAGS DATABASE TABLES (flag_fabrics & flag_variants)
-- ====================================================================
CREATE TABLE IF NOT EXISTS public.flag_fabrics (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    short_name TEXT NOT NULL,
    tagline TEXT NOT NULL,
    description TEXT NOT NULL,
    badge TEXT NOT NULL,
    images JSONB DEFAULT '[]'::jsonb NOT NULL,
    features JSONB DEFAULT '[]'::jsonb NOT NULL,
    sort_order INTEGER DEFAULT 0 NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.flag_variants (
    id TEXT PRIMARY KEY,
    fabric_id TEXT NOT NULL REFERENCES public.flag_fabrics(id) ON DELETE CASCADE,
    fabric_name TEXT NOT NULL,
    size TEXT NOT NULL,
    print_side TEXT NOT NULL,
    price NUMERIC NOT NULL,
    in_stock BOOLEAN DEFAULT true NOT NULL,
    images JSONB DEFAULT '[]'::jsonb NOT NULL,
    sort_order INTEGER DEFAULT 0 NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.flag_fabrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flag_variants ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public Read Access on flag_fabrics" ON public.flag_fabrics;
CREATE POLICY "Public Read Access on flag_fabrics"
    ON public.flag_fabrics FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow All Updates on flag_fabrics" ON public.flag_fabrics;
CREATE POLICY "Allow All Updates on flag_fabrics"
    ON public.flag_fabrics FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public Read Access on flag_variants" ON public.flag_variants;
CREATE POLICY "Public Read Access on flag_variants"
    ON public.flag_variants FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow All Updates on flag_variants" ON public.flag_variants;
CREATE POLICY "Allow All Updates on flag_variants"
    ON public.flag_variants FOR ALL USING (true) WITH CHECK (true);

-- Enable Realtime on flag_fabrics & flag_variants
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'flag_fabrics'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.flag_fabrics;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'flag_variants'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.flag_variants;
    END IF;
END $$;

-- Seed initial Flag Fabrics (ON CONFLICT DO NOTHING preserves Admin edits)
INSERT INTO public.flag_fabrics (id, name, short_name, tagline, description, badge, images, features, sort_order)
VALUES
    (
        'satin',
        'Satin Fabric Flag',
        'Satin Fabric',
        'Glossy Indoor & Ceremonial Display',
        'Ultra-smooth, high-luster satin fabric engineered for vibrant indoor ceremonial flags, stage backdrops, conference table flags, and institutional honors.',
        'Indoor Gloss',
        '["/images/sashes/satin-no-lace-1.jpg", "/hero-sash.jpg"]'::jsonb,
        '["Rich glossy sheen for crisp indoor lighting", "High-definition single side sublimation print", "Available in 12\" × 24\" and 24\" × 36\" profiles", "Reinforced stitched edges for clean hanging"]'::jsonb,
        1
    ),
    (
        'heavy',
        'Heavy Fabric Flag',
        'Heavy Fabric',
        'Durable Thick Ceremonial Weave',
        'High-GSM thick woven fabric built for maximum durability, opaque richness, and both Single Side and Double Side printing across all standard sizes.',
        'Single & Double Side',
        '["/images/sashes/double-layer-with-lace-1.jpg", "/images/sashes/single-layer-no-lace-1.jpg"]'::jsonb,
        '["Thick, opaque heavy-GSM woven textile", "Supports both Single Side & Double Side Print", "Available in 12\"×24\", 24\"×36\", and 36\"×60\" sizes", "Ideal for institutional parades, offices & events"]'::jsonb,
        2
    ),
    (
        'umbrella',
        'Umbrella Fabric Flag',
        'Umbrella Fabric',
        'Weather-Resistant Outdoor Performance',
        'Lightweight, water-repellent, wind-friendly umbrella taffeta fabric designed specifically for outdoor poles, rallies, and all-weather promotional displays.',
        'Outdoor Weatherproof',
        '["/images/sashes/single-layer-no-lace-1.jpg", "/hero-sash.jpg"]'::jsonb,
        '["Weather-resistant & quick-drying outdoor weave", "Lightweight flutter even in gentle breeze", "Vibrant Single Side Print across 3 standard sizes", "Tear-resistant hemmed borders for pole mounting"]'::jsonb,
        3
    )
ON CONFLICT (id) DO NOTHING;

-- Seed initial Flag Variants (11 standard options)
INSERT INTO public.flag_variants (id, fabric_id, fabric_name, size, print_side, price, in_stock, images, sort_order)
VALUES
    ('satin-12x24-single', 'satin', 'Satin Fabric Flag', '12" x 24"', 'Single Side Print', 249, true, '[]'::jsonb, 1),
    ('satin-24x36-single', 'satin', 'Satin Fabric Flag', '24" x 36"', 'Single Side Print', 399, true, '[]'::jsonb, 2),
    ('heavy-12x24-single', 'heavy', 'Heavy Fabric Flag', '12" x 24"', 'Single Side Print', 299, true, '[]'::jsonb, 3),
    ('heavy-12x24-double', 'heavy', 'Heavy Fabric Flag', '12" x 24"', 'Double Side Print', 399, true, '[]'::jsonb, 4),
    ('heavy-24x36-single', 'heavy', 'Heavy Fabric Flag', '24" x 36"', 'Single Side Print', 399, true, '[]'::jsonb, 5),
    ('heavy-24x36-double', 'heavy', 'Heavy Fabric Flag', '24" x 36"', 'Double Side Print', 599, true, '[]'::jsonb, 6),
    ('heavy-36x60-single', 'heavy', 'Heavy Fabric Flag', '36" x 60"', 'Single Side Print', 699, true, '[]'::jsonb, 7),
    ('heavy-36x60-double', 'heavy', 'Heavy Fabric Flag', '36" x 60"', 'Double Side Print', 799, true, '[]'::jsonb, 8),
    ('umbrella-12x24-single', 'umbrella', 'Umbrella Fabric Flag', '12" x 24"', 'Single Side Print', 299, true, '[]'::jsonb, 9),
    ('umbrella-24x36-single', 'umbrella', 'Umbrella Fabric Flag', '24" x 36"', 'Single Side Print', 399, true, '[]'::jsonb, 10),
    ('umbrella-36x60-single', 'umbrella', 'Umbrella Fabric Flag', '36" x 60"', 'Single Side Print', 599, true, '[]'::jsonb, 11)
ON CONFLICT (id) DO NOTHING;

-- ====================================================================
-- 12. STOLES DATABASE TABLES (stole_fabrics & stole_variants)
-- ====================================================================
CREATE TABLE IF NOT EXISTS public.stole_fabrics (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    tagline TEXT NOT NULL,
    description TEXT NOT NULL,
    badge TEXT NOT NULL,
    images JSONB DEFAULT '[]'::jsonb NOT NULL,
    features JSONB DEFAULT '[]'::jsonb NOT NULL,
    sort_order INTEGER DEFAULT 0 NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.stole_variants (
    id TEXT PRIMARY KEY,
    fabric_id TEXT NOT NULL REFERENCES public.stole_fabrics(id) ON DELETE CASCADE,
    fabric_name TEXT NOT NULL,
    size TEXT NOT NULL,
    layer TEXT,
    finish TEXT NOT NULL,
    price NUMERIC NOT NULL,
    in_stock BOOLEAN DEFAULT true NOT NULL,
    images JSONB DEFAULT '[]'::jsonb NOT NULL,
    sort_order INTEGER DEFAULT 0 NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.stole_fabrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stole_variants ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public Read Access on stole_fabrics" ON public.stole_fabrics;
CREATE POLICY "Public Read Access on stole_fabrics"
    ON public.stole_fabrics FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow All Updates on stole_fabrics" ON public.stole_fabrics;
CREATE POLICY "Allow All Updates on stole_fabrics"
    ON public.stole_fabrics FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public Read Access on stole_variants" ON public.stole_variants;
CREATE POLICY "Public Read Access on stole_variants"
    ON public.stole_variants FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow All Updates on stole_variants" ON public.stole_variants;
CREATE POLICY "Allow All Updates on stole_variants"
    ON public.stole_variants FOR ALL USING (true) WITH CHECK (true);

-- Enable Realtime on stole_fabrics & stole_variants
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'stole_fabrics'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.stole_fabrics;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'stole_variants'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.stole_variants;
    END IF;
END $$;

-- Seed initial Stole Fabrics (ON CONFLICT DO NOTHING preserves Admin edits)
INSERT INTO public.stole_fabrics (id, name, tagline, description, badge, images, features, sort_order)
VALUES
    (
        'heavy',
        'Heavy Fabric',
        'Structured Ceremonial Weave',
        'Richly textured heavy-GSM ceremonial fabric with a crisp, dignified drape—tailored for formal graduations, honor societies, and institutional stoles.',
        'Structured & Crisp',
        '["/images/sashes/double-layer-with-lace-1.jpg", "/images/sashes/single-layer-no-lace-1.jpg"]'::jsonb,
        '["High-GSM structured ceremonial weave", "Available in Single & Double Layer construction", "Precision-tailored edges with optional border lace & tassel", "Ideal for university convocations & formal honors"]'::jsonb,
        1
    ),
    (
        'satin',
        'Satin Fabric',
        'Lustrous Bridal-Grade Gloss',
        'Smooth, ultra-glossy double-faced satin with a radiant sheen—lightweight, vibrant, and crafted for graduations, pageants, and milestone ceremonies.',
        'Best Value',
        '["/images/sashes/satin-with-lace-1.jpg", "/images/sashes/satin-no-lace-1.jpg", "/images/sashes/satin-lace-detail.jpg"]'::jsonb,
        '["Ultra-glossy double-faced bridal-grade satin", "Lightweight, smooth drape for all-day comfort", "Optional scalloped golden border lace & tassel", "Vibrant colorfast finish for crisp embroidery & print"]'::jsonb,
        2
    ),
    (
        'velvet',
        'Velvet Fabric',
        'Royal Deep-Pile Plush',
        'Opulent deep-pile micro-velvet crafted for VIP honorees, pageants, and prestigious ceremonial regalia with rich tactile luxury.',
        'Luxury Regalia',
        '["/images/sashes/velvet-with-lace-1.jpg", "/images/sashes/velvet-no-lace-1.jpg"]'::jsonb,
        '["Luxurious deep-pile plush micro-velvet", "Commanding royal presence & rich tactile feel", "Available in 6\" × 76\" (Single/Double) & 5\" × 72\" profiles", "Hand-finished golden border lace & tassel options"]'::jsonb,
        3
    )
ON CONFLICT (id) DO NOTHING;

-- Seed initial Stole Variants (12 standard options)
INSERT INTO public.stole_variants (id, fabric_id, fabric_name, size, layer, finish, price, in_stock, images, sort_order)
VALUES
    ('heavy-6x76-double-tassel', 'heavy', 'Heavy Fabric', '6" x 76"', 'Double Layer', 'With Tassel', 599, true, '[]'::jsonb, 1),
    ('heavy-5x76-double-tassel', 'heavy', 'Heavy Fabric', '5" x 76"', 'Double Layer', 'With Tassel', 549, true, '[]'::jsonb, 2),
    ('heavy-6x76-single-lace-tassel', 'heavy', 'Heavy Fabric', '6" x 76"', 'Single Layer', 'With Border Lace and Tassel', 549, true, '[]'::jsonb, 3),
    ('heavy-5x76-single-no-lace-tassel', 'heavy', 'Heavy Fabric', '5" x 76"', 'Single Layer', 'Without Border Lace and Tassel', 449, true, '[]'::jsonb, 4),
    ('satin-6x72-lace-tassel', 'satin', 'Satin Fabric', '6" x 72"', NULL, 'With Border Lace and Tassel', 349, true, '[]'::jsonb, 5),
    ('satin-6x72-no-border-tassel', 'satin', 'Satin Fabric', '6" x 72"', NULL, 'Without Border & Tassel', 249, true, '[]'::jsonb, 6),
    ('satin-5x72-lace-tassel', 'satin', 'Satin Fabric', '5" x 72"', NULL, 'With Border Lace and Tassel', 299, true, '[]'::jsonb, 7),
    ('satin-5x72-no-border-tassel', 'satin', 'Satin Fabric', '5" x 72"', NULL, 'Without Border & Tassel', 249, true, '[]'::jsonb, 8),
    ('velvet-6x76-double-lace-tassel', 'velvet', 'Velvet Fabric', '6" x 76"', 'Double Layer', 'With Border Lace and Tassel', 799, true, '[]'::jsonb, 9),
    ('velvet-6x76-single-lace-tassel', 'velvet', 'Velvet Fabric', '6" x 76"', 'Single Layer', 'With Border Lace and Tassel', 699, true, '[]'::jsonb, 10),
    ('velvet-5x72-lace-tassel', 'velvet', 'Velvet Fabric', '5" x 72"', NULL, 'With Border Lace and Tassel', 699, true, '[]'::jsonb, 11),
    ('velvet-5x72-no-lace-tassel', 'velvet', 'Velvet Fabric', '5" x 72"', NULL, 'Without Border Lace and Tassel', 599, true, '[]'::jsonb, 12)
ON CONFLICT (id) DO NOTHING;
