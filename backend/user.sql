-- CivicOS Initial Schema
-- Run: psql -U postgres -d civicos -f 001_initial_schema.sql

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS postgis;

-- ─────────────────────────────────────────
-- USERS
-- ─────────────────────────────────────────
CREATE TYPE user_role AS ENUM ('citizen', 'admin', 'contractor', 'volunteer', 'department_officer');

CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(150) UNIQUE,
  phone         VARCHAR(20) UNIQUE,
  password_hash VARCHAR(255),
  role          user_role NOT NULL DEFAULT 'citizen',
  trust_score   FLOAT NOT NULL DEFAULT 1.0,       -- 0.0 to 5.0
  ward          VARCHAR(50),
  avatar_url    VARCHAR(500),
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- ISSUES
-- ─────────────────────────────────────────
CREATE TYPE issue_category AS ENUM (
  'road', 'drainage', 'garbage', 'water_leakage',
  'streetlight', 'electric_wire', 'public_property', 'other'
);

CREATE TYPE issue_status AS ENUM (
  'open', 'verified', 'assigned', 'in_progress',
  'completed', 'closed', 'rejected', 'escalated'
);

CREATE TYPE issue_severity AS ENUM ('low', 'medium', 'high', 'critical');

CREATE TABLE issues (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reporter_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title            VARCHAR(200) NOT NULL,
  description      TEXT,
  category         issue_category NOT NULL,

  -- Location
  latitude         DOUBLE PRECISION NOT NULL,
  longitude        DOUBLE PRECISION NOT NULL,
  location         GEOGRAPHY(POINT, 4326),  -- PostGIS point
  address          VARCHAR(300),
  ward             VARCHAR(50),

  -- Severity
  severity_claimed issue_severity NOT NULL DEFAULT 'medium',
  severity_final   FLOAT,           -- computed: 0.5*user + 0.3*community + 0.2*AI
  priority_score   FLOAT DEFAULT 0, -- dynamic priority engine

  -- Flags
  status           issue_status NOT NULL DEFAULT 'open',
  is_emergency     BOOLEAN NOT NULL DEFAULT FALSE,
  is_duplicate     BOOLEAN NOT NULL DEFAULT FALSE,
  duplicate_of     UUID REFERENCES issues(id),

  -- Community stats (denormalised for performance)
  upvote_count     INT NOT NULL DEFAULT 0,
  verification_count INT NOT NULL DEFAULT 0,
  affected_population INT DEFAULT 0,

  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_at        TIMESTAMPTZ
);

-- Geo index for nearby queries
CREATE INDEX idx_issues_location ON issues USING GIST(location);
CREATE INDEX idx_issues_status   ON issues(status);
CREATE INDEX idx_issues_category ON issues(category);
CREATE INDEX idx_issues_ward     ON issues(ward);

-- Auto-populate PostGIS point from lat/lng
CREATE OR REPLACE FUNCTION set_issue_location()
RETURNS TRIGGER AS $$
BEGIN
  NEW.location := ST_SetSRID(ST_MakePoint(NEW.longitude, NEW.latitude), 4326)::geography;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_issue_location
BEFORE INSERT OR UPDATE OF latitude, longitude ON issues
FOR EACH ROW EXECUTE FUNCTION set_issue_location();

-- ─────────────────────────────────────────
-- ISSUE IMAGES
-- ─────────────────────────────────────────
CREATE TYPE image_type AS ENUM ('report', 'evidence', 'before', 'after');

CREATE TABLE issue_images (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  issue_id    UUID NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
  uploaded_by UUID NOT NULL REFERENCES users(id),
  url         VARCHAR(500) NOT NULL,
  public_id   VARCHAR(200),   -- Cloudinary public_id
  type        image_type NOT NULL DEFAULT 'report',
  metadata    JSONB,          -- exif, gps, timestamp
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_images_issue ON issue_images(issue_id);

-- ─────────────────────────────────────────
-- ISSUE SUPPORTS (upvotes)
-- ─────────────────────────────────────────
CREATE TABLE issue_supports (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  issue_id   UUID NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(issue_id, user_id)
);

CREATE INDEX idx_supports_issue ON issue_supports(issue_id);

-- ─────────────────────────────────────────
-- ISSUE VERIFICATIONS (citizen close power)
-- ─────────────────────────────────────────
CREATE TYPE verification_verdict AS ENUM ('confirmed', 'resolved', 'not_resolved', 'fake');

CREATE TABLE issue_verifications (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  issue_id     UUID NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
  user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  verdict      verification_verdict NOT NULL,
  evidence_url VARCHAR(500),
  note         TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(issue_id, user_id)
);

CREATE INDEX idx_verifications_issue ON issue_verifications(issue_id);

-- ─────────────────────────────────────────
-- DEPARTMENTS
-- ─────────────────────────────────────────
CREATE TABLE departments (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name          VARCHAR(100) NOT NULL,
  type          VARCHAR(50),   -- road, water, electric, sanitation
  contact_email VARCHAR(150),
  contact_phone VARCHAR(20),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- CONTRACTORS
-- ─────────────────────────────────────────
CREATE TABLE contractors (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  company_name      VARCHAR(150),
  license_number    VARCHAR(100),
  reliability_score FLOAT NOT NULL DEFAULT 3.0,  -- 0-5, CRS formula
  total_jobs        INT NOT NULL DEFAULT 0,
  completed_jobs    INT NOT NULL DEFAULT 0,
  fraud_flags       INT NOT NULL DEFAULT 0,
  is_blacklisted    BOOLEAN NOT NULL DEFAULT FALSE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- WORK ORDERS
-- ─────────────────────────────────────────
CREATE TYPE work_order_status AS ENUM (
  'pending', 'accepted', 'in_progress', 'proof_submitted',
  'citizen_verified', 'payment_released', 'failed', 'disputed'
);

CREATE TABLE work_orders (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  issue_id        UUID NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
  contractor_id   UUID NOT NULL REFERENCES contractors(id),
  department_id   UUID REFERENCES departments(id),
  status          work_order_status NOT NULL DEFAULT 'pending',

  before_image_url VARCHAR(500),
  after_image_url  VARCHAR(500),
  before_geo_lat   DOUBLE PRECISION,
  before_geo_lng   DOUBLE PRECISION,
  after_geo_lat    DOUBLE PRECISION,
  after_geo_lng    DOUBLE PRECISION,

  estimated_cost   DECIMAL(10,2),
  actual_cost      DECIMAL(10,2),

  -- AI fraud check result
  ai_proof_valid   BOOLEAN,
  ai_proof_notes   TEXT,

  assigned_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  started_at       TIMESTAMPTZ,
  completed_at     TIMESTAMPTZ,
  verified_at      TIMESTAMPTZ
);

CREATE INDEX idx_wo_issue       ON work_orders(issue_id);
CREATE INDEX idx_wo_contractor  ON work_orders(contractor_id);

-- ─────────────────────────────────────────
-- AI ANALYSIS
-- ─────────────────────────────────────────
CREATE TABLE ai_analysis (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  issue_id        UUID NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
  ai_severity     FLOAT,          -- 0-1 scale
  is_duplicate    BOOLEAN DEFAULT FALSE,
  duplicate_of    UUID REFERENCES issues(id),
  is_emergency    BOOLEAN DEFAULT FALSE,
  fraud_flag      BOOLEAN DEFAULT FALSE,
  nlp_keywords    TEXT[],
  confidence      FLOAT,
  raw_response    JSONB,
  analyzed_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ai_issue ON ai_analysis(issue_id);

-- ─────────────────────────────────────────
-- REPAIR HISTORY (audit log)
-- ─────────────────────────────────────────
CREATE TABLE repair_history (
  id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  issue_id       UUID NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
  work_order_id  UUID REFERENCES work_orders(id),
  event          VARCHAR(100) NOT NULL,   -- e.g. 'assigned', 'completed', 'reopened'
  notes          TEXT,
  performed_by   UUID REFERENCES users(id),
  logged_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_rh_issue ON repair_history(issue_id);

-- ─────────────────────────────────────────
-- NOTIFICATIONS
-- ─────────────────────────────────────────
CREATE TABLE notifications (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  issue_id   UUID REFERENCES issues(id) ON DELETE CASCADE,
  type       VARCHAR(50) NOT NULL,   -- 'status_change','emergency','fraud_alert'
  title      VARCHAR(200),
  body       TEXT,
  is_read    BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notif_user ON notifications(user_id);

-- ─────────────────────────────────────────
-- UPDATED_AT auto-trigger
-- ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION touch_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_updated     BEFORE UPDATE ON users     FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
CREATE TRIGGER trg_issues_updated    BEFORE UPDATE ON issues    FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
CREATE TRIGGER trg_cont_updated      BEFORE UPDATE ON contractors FOR EACH ROW EXECUTE FUNCTION touch_updated_at();