-- Hangerlog initial schema
-- Requires PostgreSQL 14+ with the PostGIS extension available.

CREATE EXTENSION IF NOT EXISTS postgis;

-- ---------------------------------------------------------------------------
-- People and sessions
-- ---------------------------------------------------------------------------

CREATE TABLE users (
	id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	email         text NOT NULL,
	display_name  text NOT NULL,
	password_hash text NOT NULL,
	role          text NOT NULL DEFAULT 'climber'
	              CHECK (role IN ('climber', 'rebolter', 'steward', 'admin')),
	created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_key ON users (lower(email));

CREATE TABLE sessions (
	id         text PRIMARY KEY, -- sha256 of the session token, hex encoded
	user_id    uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
	expires_at timestamptz NOT NULL,
	created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_user_id_idx ON sessions (user_id);

-- ---------------------------------------------------------------------------
-- Photos (stored on local disk or any S3-compatible bucket)
-- ---------------------------------------------------------------------------

CREATE TABLE photos (
	id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	storage_key  text NOT NULL UNIQUE,
	content_type text NOT NULL,
	width        integer,
	height       integer,
	bytes        integer NOT NULL,
	uploaded_by  uuid REFERENCES users (id) ON DELETE SET NULL,
	created_at   timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Places: organizations, crags, routes, bolts
-- ---------------------------------------------------------------------------

CREATE TABLE organizations (
	id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	slug       text NOT NULL UNIQUE,
	name       text NOT NULL,
	website    text,
	created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE crags (
	id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	organization_id     uuid REFERENCES organizations (id) ON DELETE SET NULL,
	slug                text NOT NULL UNIQUE,
	name                text NOT NULL,
	region              text,
	description         text,
	environment         text NOT NULL DEFAULT 'inland'
	                    CHECK (environment IN ('inland', 'coastal', 'desert', 'alpine', 'humid')),
	location            geography (Point, 4326),
	default_bolted_year integer CHECK (default_bolted_year BETWEEN 1950 AND 2100),
	openbeta_uuid       uuid UNIQUE,
	created_at          timestamptz NOT NULL DEFAULT now(),
	updated_at          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX crags_location_idx ON crags USING gist (location);

CREATE TABLE routes (
	id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	crag_id        uuid NOT NULL REFERENCES crags (id) ON DELETE CASCADE,
	slug           text NOT NULL,
	name           text NOT NULL,
	grade          text,
	sector         text,
	route_type     text NOT NULL DEFAULT 'sport'
	               CHECK (route_type IN ('sport', 'mixed', 'trad', 'top-rope')),
	length_m       numeric(6, 1),
	traffic        smallint NOT NULL DEFAULT 3 CHECK (traffic BETWEEN 1 AND 5),
	bolted_year    integer CHECK (bolted_year BETWEEN 1950 AND 2100),
	first_ascent   text,
	description    text,
	location       geography (Point, 4326),
	topo_photo_id  uuid REFERENCES photos (id) ON DELETE SET NULL,
	openbeta_uuid  uuid UNIQUE,
	sort_order     integer NOT NULL DEFAULT 0,
	created_at     timestamptz NOT NULL DEFAULT now(),
	updated_at     timestamptz NOT NULL DEFAULT now(),
	UNIQUE (crag_id, slug)
);
CREATE INDEX routes_crag_id_idx ON routes (crag_id, sort_order);
CREATE INDEX routes_location_idx ON routes USING gist (location);

CREATE TABLE bolts (
	id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	route_id   uuid NOT NULL REFERENCES routes (id) ON DELETE CASCADE,
	position   integer NOT NULL CHECK (position >= 1),
	kind       text NOT NULL DEFAULT 'bolt' CHECK (kind IN ('bolt', 'anchor')),
	label      text,
	topo_x     real CHECK (topo_x BETWEEN 0 AND 1),
	topo_y     real CHECK (topo_y BETWEEN 0 AND 1),
	created_at timestamptz NOT NULL DEFAULT now(),
	UNIQUE (route_id, position) DEFERRABLE INITIALLY IMMEDIATE
);

-- ---------------------------------------------------------------------------
-- Lifetime record: hardware installations and condition reports
-- ---------------------------------------------------------------------------

CREATE TABLE installations (
	id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	bolt_id         uuid NOT NULL REFERENCES bolts (id) ON DELETE CASCADE,
	installed_on    date NOT NULL,
	installed_by    uuid REFERENCES users (id) ON DELETE SET NULL,
	crew            text,
	brand           text,
	model           text,
	steel_grade     text NOT NULL DEFAULT 'unknown'
	                CHECK (steel_grade IN ('plated', '304', '316', 'hcr', 'titanium', 'unknown')),
	method          text NOT NULL DEFAULT 'unknown'
	                CHECK (method IN ('glue-in', 'mechanical', 'unknown')),
	diameter_mm     numeric(4, 1),
	length_mm       numeric(5, 1),
	is_original     boolean NOT NULL DEFAULT false,
	removed_hardware text,
	funding_source  text,
	volunteer_hours numeric(6, 2) CHECK (volunteer_hours >= 0),
	cost_cents      integer CHECK (cost_cents >= 0),
	notes           text,
	photo_id        uuid REFERENCES photos (id) ON DELETE SET NULL,
	created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX installations_bolt_idx ON installations (bolt_id, installed_on DESC, created_at DESC);
CREATE INDEX installations_date_idx ON installations (installed_on);

CREATE TABLE bolt_reports (
	id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	bolt_id         uuid NOT NULL REFERENCES bolts (id) ON DELETE CASCADE,
	client_id       uuid UNIQUE, -- set by offline clients so retried uploads are idempotent
	reporter_id     uuid REFERENCES users (id) ON DELETE SET NULL,
	reporter_name   text,
	issue           text NOT NULL
	                CHECK (issue IN ('ok', 'spinner', 'rust', 'cracked_hanger', 'loose_nut',
	                                 'worn_anchor', 'missing', 'glue_failure', 'rock_damage', 'other')),
	severity        smallint NOT NULL CHECK (severity BETWEEN 0 AND 4),
	note            text,
	photo_id        uuid REFERENCES photos (id) ON DELETE SET NULL,
	status          text NOT NULL DEFAULT 'open'
	                CHECK (status IN ('open', 'acknowledged', 'resolved', 'dismissed')),
	resolved_at     timestamptz,
	resolved_by     uuid REFERENCES users (id) ON DELETE SET NULL,
	resolution_note text,
	installation_id uuid REFERENCES installations (id) ON DELETE SET NULL,
	observed_on     date NOT NULL DEFAULT CURRENT_DATE,
	created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX bolt_reports_bolt_idx ON bolt_reports (bolt_id, status);
CREATE INDEX bolt_reports_created_idx ON bolt_reports (created_at DESC);

-- Latest hardware on each bolt (most recent installation wins)
CREATE VIEW bolt_current_hardware AS
SELECT DISTINCT ON (i.bolt_id) i.*
FROM installations i
ORDER BY i.bolt_id, i.installed_on DESC, i.created_at DESC;
