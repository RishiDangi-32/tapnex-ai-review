-- TAPNEXX PostgreSQL Schema Migration (001_init.sql)
-- Target: Supabase PostgreSQL (accessed server-side via node-postgres `pg`)
-- Safe to re-run: fully idempotent and wrapped in a single transaction.

BEGIN;

-- =============================================================================
-- 1. Platform Administrators (Single Super-Admin Account)
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.admins (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'super_admin',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_admins_email_lower
  ON public.admins (LOWER(email));

-- =============================================================================
-- 2. Businesses (Permanent IDs and Slugs for QR & NFC Links)
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.businesses (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  google_review_url TEXT NOT NULL,
  profile_photo_url TEXT NOT NULL DEFAULT '',
  header_photo_url TEXT NOT NULL DEFAULT '',
  slug TEXT NOT NULL UNIQUE,
  custom_keywords JSONB NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(custom_keywords) = 'array'),
  disabled_keywords JSONB NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(disabled_keywords) = 'array'),
  connect_links JSONB NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(connect_links) = 'object'),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_businesses_slug_lower
  ON public.businesses (LOWER(slug));

CREATE INDEX IF NOT EXISTS idx_businesses_category
  ON public.businesses (category);

CREATE INDEX IF NOT EXISTS idx_businesses_updated_at
  ON public.businesses (updated_at DESC);

-- =============================================================================
-- 3. Anonymous Daily Usage Statistics (Zero Customer Review Text Stored)
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.usage_stats (
  business_id TEXT NOT NULL
    REFERENCES public.businesses(id) ON DELETE CASCADE,
  date TEXT NOT NULL
    CHECK (date ~ '^\d{4}-\d{2}-\d{2}$'),
  page_visits INTEGER NOT NULL DEFAULT 0
    CHECK (page_visits >= 0),
  generation_count INTEGER NOT NULL DEFAULT 0
    CHECK (generation_count >= 0),
  PRIMARY KEY (business_id, date)
);

CREATE INDEX IF NOT EXISTS idx_usage_stats_date
  ON public.usage_stats (date);

-- =============================================================================
-- 4. Platform Settings
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.settings (key, value, updated_at)
VALUES
  ('brandName', 'TAPNEXX', NOW()),
  ('tagline', 'One Tap. Endless Possibilities.', NOW()),
  ('publicAppUrl', '', NOW())
ON CONFLICT (key) DO NOTHING;

-- =============================================================================
-- 5. Supabase Public API Lockdown (Server-Only Access via `pg`)
-- =============================================================================
-- TAPNEXX queries PostgreSQL exclusively from the Express backend (`postgres` role).
-- Enabling RLS with no permissive policies and revoking privileges from `anon` and
-- `authenticated` prevents direct exposure through Supabase PostgREST endpoints.
ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usage_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON TABLE public.admins, public.businesses, public.usage_stats, public.settings FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON TABLE public.admins, public.businesses, public.usage_stats, public.settings FROM authenticated;
  END IF;
END
$$;

COMMIT;
