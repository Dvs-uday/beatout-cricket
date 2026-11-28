-- ==============================================================================
-- BEATOUT CRICKET DATABASE SCHEMA
-- Casual Cricket ("One-Miss-Out" / "Beat-Out") PWA
-- ==============================================================================

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 2. TABLES

-- Admin Settings (PIN hash storage)
CREATE TABLE IF NOT EXISTS settings (
    id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    pin_hash TEXT NOT NULL,
    failed_attempts INT NOT NULL DEFAULT 0,
    last_failed_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Players (20+ pool, soft-delete via is_active)
CREATE TABLE IF NOT EXISTS players (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Matches
CREATE TABLE IF NOT EXISTS matches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    match_date DATE NOT NULL DEFAULT CURRENT_DATE,
    title TEXT,
    status TEXT NOT NULL DEFAULT 'setup' CHECK (status IN ('setup', 'live', 'completed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);

-- Match Squad & Batting Order
CREATE TABLE IF NOT EXISTS match_players (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    player_id UUID NOT NULL REFERENCES players(id) ON DELETE RESTRICT,
    batting_order INT NOT NULL,
    is_present BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_match_player UNIQUE (match_id, player_id),
    CONSTRAINT uq_match_order UNIQUE (match_id, batting_order)
);

-- Match Rounds (A round is complete once all present players have batted)
CREATE TABLE IF NOT EXISTS rounds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    round_number INT NOT NULL,
    status TEXT NOT NULL DEFAULT 'live' CHECK (status IN ('live', 'completed')),
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ended_at TIMESTAMPTZ,
    CONSTRAINT uq_match_round UNIQUE (match_id, round_number)
);

-- Innings (Crease survival time for each batsman)
CREATE TABLE IF NOT EXISTS innings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    round_id UUID NOT NULL REFERENCES rounds(id) ON DELETE CASCADE,
    match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    batsman_id UUID NOT NULL REFERENCES players(id) ON DELETE RESTRICT,
    bowler_id UUID REFERENCES players(id) ON DELETE RESTRICT,
    out_type TEXT CHECK (out_type IN ('bowled', 'caught') OR out_type IS NULL),
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ended_at TIMESTAMPTZ,
    paused_at TIMESTAMPTZ,
    paused_total_seconds INT NOT NULL DEFAULT 0,
    duration_seconds INT,
    is_not_out BOOLEAN NOT NULL DEFAULT FALSE,
    sequence_no INT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_bowler_not_batsman CHECK (bowler_id IS NULL OR bowler_id <> batsman_id)
);

-- Audit log for innings edits, undos, and admin corrections
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    action TEXT NOT NULL,
    entity_id UUID,
    details JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Innings action history for multiple-level Undo
CREATE TABLE IF NOT EXISTS undo_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    action_type TEXT NOT NULL,
    snapshot JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. INDEXES
CREATE INDEX IF NOT EXISTS idx_match_players_match ON match_players(match_id, batting_order);
CREATE INDEX IF NOT EXISTS idx_rounds_match ON rounds(match_id, round_number);
CREATE INDEX IF NOT EXISTS idx_innings_match_round ON innings(match_id, round_id, sequence_no);
CREATE INDEX IF NOT EXISTS idx_innings_batsman ON innings(batsman_id);
CREATE INDEX IF NOT EXISTS idx_innings_bowler ON innings(bowler_id);
CREATE INDEX IF NOT EXISTS idx_matches_date ON matches(match_date DESC);

-- 4. ROW LEVEL SECURITY (RLS)
ALTER TABLE settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE players ENABLE ROW LEVEL SECURITY;
ALTER TABLE matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE match_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE rounds ENABLE ROW LEVEL SECURITY;
ALTER TABLE innings ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE undo_history ENABLE ROW LEVEL SECURITY;

-- Public (anon) Read-Only Policies
DROP POLICY IF EXISTS "Public can view players" ON players;
CREATE POLICY "Public can view players" ON players FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public can view matches" ON matches;
CREATE POLICY "Public can view matches" ON matches FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public can view match_players" ON match_players;
CREATE POLICY "Public can view match_players" ON match_players FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public can view rounds" ON rounds;
CREATE POLICY "Public can view rounds" ON rounds FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public can view innings" ON innings;
CREATE POLICY "Public can view innings" ON innings FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public can view audit_logs" ON audit_logs;
CREATE POLICY "Public can view audit_logs" ON audit_logs FOR SELECT USING (true);

-- No public select on settings pin_hash, only accessible via SECURITY DEFINER functions!
-- Settings table is locked from public direct queries to protect PIN hash.

-- 5. VIEWS (Batting & Bowling Metrics with exact tie-breaking logic)

-- Innings enriched view with match dates for period filtering
CREATE OR REPLACE VIEW v_innings_detailed AS
SELECT 
    i.id,
    i.round_id,
    i.match_id,
    m.match_date,
    r.round_number,
    i.batsman_id,
    p_bat.name AS batsman_name,
    i.bowler_id,
    p_bowl.name AS bowler_name,
    i.out_type,
    i.started_at,
    i.ended_at,
    i.paused_total_seconds,
    i.duration_seconds,
    i.is_not_out,
    i.sequence_no,
    i.created_at
FROM innings i
JOIN matches m ON i.match_id = m.id
JOIN rounds r ON i.round_id = r.id
JOIN players p_bat ON i.batsman_id = p_bat.id
LEFT JOIN players p_bowl ON i.bowler_id = p_bowl.id;

-- Batting Stats Overall
-- Tie-breaker: Total survival time DESC, then best single innings DESC
CREATE OR REPLACE VIEW batting_stats_overall AS
SELECT 
    p.id AS player_id,
    p.name AS player_name,
    COUNT(i.id)::INT AS total_innings,
    COALESCE(SUM(i.duration_seconds), 0)::INT AS total_survival_seconds,
    CASE 
        WHEN COUNT(i.id) > 0 THEN ROUND(AVG(COALESCE(i.duration_seconds, 0)))::INT 
        ELSE 0 
    END AS avg_survival_seconds,
    COALESCE(MAX(i.duration_seconds), 0)::INT AS best_single_seconds,
    COUNT(CASE WHEN i.out_type = 'bowled' THEN 1 END)::INT AS times_bowled,
    COUNT(CASE WHEN i.out_type = 'caught' THEN 1 END)::INT AS times_caught,
    COUNT(CASE WHEN i.is_not_out THEN 1 END)::INT AS not_outs,
    COUNT(DISTINCT i.match_id)::INT AS matches_played,
    RANK() OVER (ORDER BY COALESCE(SUM(i.duration_seconds), 0) DESC, COALESCE(MAX(i.duration_seconds), 0) DESC) AS rank
FROM players p
LEFT JOIN innings i ON p.id = i.batsman_id AND i.duration_seconds IS NOT NULL
GROUP BY p.id, p.name;

-- Batting Stats Per Match
CREATE OR REPLACE VIEW batting_stats_per_match AS
SELECT 
    i.match_id,
    m.match_date,
    p.id AS player_id,
    p.name AS player_name,
    COUNT(i.id)::INT AS innings_count,
    COALESCE(SUM(i.duration_seconds), 0)::INT AS total_survival_seconds,
    ROUND(AVG(COALESCE(i.duration_seconds, 0)))::INT AS avg_survival_seconds,
    COALESCE(MAX(i.duration_seconds), 0)::INT AS best_single_seconds,
    COUNT(CASE WHEN i.out_type = 'bowled' THEN 1 END)::INT AS times_bowled,
    COUNT(CASE WHEN i.out_type = 'caught' THEN 1 END)::INT AS times_caught,
    COUNT(CASE WHEN i.is_not_out THEN 1 END)::INT AS not_outs,
    RANK() OVER (
        PARTITION BY i.match_id 
        ORDER BY COALESCE(SUM(i.duration_seconds), 0) DESC, COALESCE(MAX(i.duration_seconds), 0) DESC
    ) AS rank
FROM innings i
JOIN matches m ON i.match_id = m.id
JOIN players p ON i.batsman_id = p.id
WHERE i.duration_seconds IS NOT NULL
GROUP BY i.match_id, m.match_date, p.id, p.name;

-- Batting Stats Per Round
CREATE OR REPLACE VIEW batting_stats_per_round AS
SELECT 
    i.match_id,
    i.round_id,
    r.round_number,
    p.id AS player_id,
    p.name AS player_name,
    COALESCE(i.duration_seconds, 0)::INT AS duration_seconds,
    i.out_type,
    i.bowler_id,
    p_bowl.name AS bowler_name,
    i.is_not_out,
    RANK() OVER (
        PARTITION BY i.round_id 
        ORDER BY COALESCE(i.duration_seconds, 0) DESC
    ) AS rank
FROM innings i
JOIN rounds r ON i.round_id = r.id
JOIN players p ON i.batsman_id = p.id
LEFT JOIN players p_bowl ON i.bowler_id = p_bowl.id
WHERE i.duration_seconds IS NOT NULL;

-- Bowling Stats Overall
-- Tie-breaker: Wickets DESC, then wickets per match DESC, then bowled count DESC
CREATE OR REPLACE VIEW bowling_stats_overall AS
WITH round_counts AS (
    SELECT COUNT(DISTINCT r.id) AS total_rounds_played FROM rounds r
)
SELECT 
    p.id AS player_id,
    p.name AS player_name,
    COUNT(i.id)::INT AS total_wickets,
    COUNT(CASE WHEN i.out_type = 'bowled' THEN 1 END)::INT AS bowled_count,
    COUNT(CASE WHEN i.out_type = 'caught' THEN 1 END)::INT AS caught_count,
    COUNT(DISTINCT i.match_id)::INT AS matches_bowled_in,
    ROUND(
        CASE 
            WHEN COUNT(DISTINCT i.match_id) > 0 
            THEN COUNT(i.id)::NUMERIC / COUNT(DISTINCT i.match_id)::NUMERIC 
            ELSE 0 
        END, 
        2
    ) AS wickets_per_match,
    ROUND(
        CASE 
            WHEN (SELECT total_rounds_played FROM round_counts) > 0 
            THEN COUNT(i.id)::NUMERIC / (SELECT total_rounds_played FROM round_counts)::NUMERIC 
            ELSE 0 
        END, 
        2
    ) AS wickets_per_round,
    RANK() OVER (
        ORDER BY 
            COUNT(i.id) DESC, 
            (CASE WHEN COUNT(DISTINCT i.match_id) > 0 THEN COUNT(i.id)::NUMERIC / COUNT(DISTINCT i.match_id)::NUMERIC ELSE 0 END) DESC,
            COUNT(CASE WHEN i.out_type = 'bowled' THEN 1 END) DESC
    ) AS rank
FROM players p
LEFT JOIN innings i ON p.id = i.bowler_id AND i.out_type IS NOT NULL
GROUP BY p.id, p.name;

-- Bowling Stats Per Match
CREATE OR REPLACE VIEW bowling_stats_per_match AS
SELECT 
    i.match_id,
    m.match_date,
    p.id AS player_id,
    p.name AS player_name,
    COUNT(i.id)::INT AS total_wickets,
    COUNT(CASE WHEN i.out_type = 'bowled' THEN 1 END)::INT AS bowled_count,
    COUNT(CASE WHEN i.out_type = 'caught' THEN 1 END)::INT AS caught_count,
    RANK() OVER (
        PARTITION BY i.match_id 
        ORDER BY COUNT(i.id) DESC, COUNT(CASE WHEN i.out_type = 'bowled' THEN 1 END) DESC
    ) AS rank
FROM innings i
JOIN matches m ON i.match_id = m.id
JOIN players p ON i.bowler_id = p.id
WHERE i.bowler_id IS NOT NULL AND i.out_type IS NOT NULL
GROUP BY i.match_id, m.match_date, p.id, p.name;

-- Bowling Stats Per Round
CREATE OR REPLACE VIEW bowling_stats_per_round AS
SELECT 
    i.match_id,
    i.round_id,
    r.round_number,
    p.id AS player_id,
    p.name AS player_name,
    COUNT(i.id)::INT AS total_wickets,
    COUNT(CASE WHEN i.out_type = 'bowled' THEN 1 END)::INT AS bowled_count,
    COUNT(CASE WHEN i.out_type = 'caught' THEN 1 END)::INT AS caught_count,
    RANK() OVER (
        PARTITION BY i.round_id 
        ORDER BY COUNT(i.id) DESC, COUNT(CASE WHEN i.out_type = 'bowled' THEN 1 END) DESC
    ) AS rank
FROM innings i
JOIN rounds r ON i.round_id = r.id
JOIN players p ON i.bowler_id = p.id
WHERE i.bowler_id IS NOT NULL AND i.out_type IS NOT NULL
GROUP BY i.match_id, i.round_id, r.round_number, p.id, p.name;

-- Head to Head Dismissals (Who gets who out most)
CREATE OR REPLACE VIEW v_head_to_head AS
SELECT 
    i.batsman_id,
    p_bat.name AS batsman_name,
    i.bowler_id,
    p_bowl.name AS bowler_name,
    COUNT(i.id)::INT AS dismissal_count,
    COUNT(CASE WHEN i.out_type = 'bowled' THEN 1 END)::INT AS bowled_count,
    COUNT(CASE WHEN i.out_type = 'caught' THEN 1 END)::INT AS caught_count
FROM innings i
JOIN players p_bat ON i.batsman_id = p_bat.id
JOIN players p_bowl ON i.bowler_id = p_bowl.id
WHERE i.out_type IS NOT NULL
GROUP BY i.batsman_id, p_bat.name, i.bowler_id, p_bowl.name;

-- 6. SECURITY DEFINER RPC FUNCTIONS

-- Helper function to verify Admin PIN and raise exception on error with delay
CREATE OR REPLACE FUNCTION check_admin_pin(p_pin TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_hash TEXT;
    v_valid BOOLEAN;
BEGIN
    SELECT pin_hash INTO v_hash FROM settings WHERE id = 1;
    
    IF v_hash IS NULL THEN
        RAISE EXCEPTION 'Settings not initialized. Please run database setup.';
    END IF;

    IF p_pin IS NULL OR length(p_pin) < 4 THEN
        PERFORM pg_sleep(0.3);
        RAISE EXCEPTION 'INVALID_PIN: Admin PIN must be at least 4 digits.';
    END IF;

    v_valid := (crypt(p_pin, v_hash) = v_hash);

    IF NOT v_valid THEN
        UPDATE settings 
        SET failed_attempts = failed_attempts + 1,
            last_failed_at = NOW()
        WHERE id = 1;

        PERFORM pg_sleep(0.4);
        RAISE EXCEPTION 'INVALID_PIN: Incorrect admin PIN entered.';
    ELSE
        -- Reset failed attempts on success
        UPDATE settings SET failed_attempts = 0 WHERE id = 1;
        RETURN TRUE;
    END IF;
END;
$$;

-- Verify PIN (non-throwing for UI checking)
CREATE OR REPLACE FUNCTION verify_admin_pin(p_pin TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_hash TEXT;
    v_valid BOOLEAN;
BEGIN
    SELECT pin_hash INTO v_hash FROM settings WHERE id = 1;
    IF v_hash IS NULL THEN
        RETURN FALSE;
    END IF;

    v_valid := (crypt(p_pin, v_hash) = v_hash);
    IF NOT v_valid THEN
        PERFORM pg_sleep(0.3);
        RETURN FALSE;
    END IF;

    RETURN TRUE;
END;
$$;

-- Change Admin PIN
CREATE OR REPLACE FUNCTION change_admin_pin(p_old_pin TEXT, p_new_pin TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    PERFORM check_admin_pin(p_old_pin);

    IF p_new_pin IS NULL OR length(trim(p_new_pin)) < 4 OR length(trim(p_new_pin)) > 8 THEN
        RAISE EXCEPTION 'New PIN must be between 4 and 8 digits.';
    END IF;

    UPDATE settings 
    SET pin_hash = crypt(trim(p_new_pin), gen_salt('bf', 8)),
        failed_attempts = 0,
        updated_at = NOW()
    WHERE id = 1;

    INSERT INTO audit_logs (action, details)
    VALUES ('CHANGE_PIN', jsonb_build_object('timestamp', NOW()));

    RETURN TRUE;
END;
$$;

-- Add Single Player
CREATE OR REPLACE FUNCTION add_player(
    p_pin TEXT, 
    p_name TEXT,
    p_batting_style TEXT DEFAULT 'right_hand',
    p_bowling_hand TEXT DEFAULT 'right_arm',
    p_bowling_style TEXT DEFAULT 'pace',
    p_player_role TEXT DEFAULT 'all_rounder'
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_clean_name TEXT;
    v_id UUID;
BEGIN
    PERFORM check_admin_pin(p_pin);

    v_clean_name := trim(p_name);
    IF v_clean_name IS NULL OR length(v_clean_name) = 0 THEN
        RAISE EXCEPTION 'Player name cannot be empty.';
    END IF;

    INSERT INTO players (name, is_active, batting_style, bowling_hand, bowling_style, player_role)
    VALUES (
        v_clean_name, 
        true,
        COALESCE(p_batting_style, 'right_hand'),
        COALESCE(p_bowling_hand, 'right_arm'),
        COALESCE(p_bowling_style, 'pace'),
        COALESCE(p_player_role, 'all_rounder')
    )
    RETURNING id INTO v_id;

    RETURN v_id;
END;
$$;

-- Bulk Add Players
CREATE OR REPLACE FUNCTION bulk_add_players(p_pin TEXT, p_names TEXT[])
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_name TEXT;
    v_count INT := 0;
    v_clean TEXT;
BEGIN
    PERFORM check_admin_pin(p_pin);

    FOREACH v_name IN ARRAY p_names LOOP
        v_clean := trim(v_name);
        IF length(v_clean) > 0 THEN
            INSERT INTO players (name, is_active)
            VALUES (v_clean, true)
            ON CONFLICT (name) DO UPDATE 
            SET is_active = true;
            v_count := v_count + 1;
        END IF;
    END LOOP;

    RETURN v_count;
END;
$$;

-- Update / Rename / Style / Soft-deactivate Player
CREATE OR REPLACE FUNCTION update_player(
    p_pin TEXT, 
    p_player_id UUID, 
    p_name TEXT, 
    p_is_active BOOLEAN,
    p_batting_style TEXT DEFAULT 'right_hand',
    p_bowling_hand TEXT DEFAULT 'right_arm',
    p_bowling_style TEXT DEFAULT 'pace',
    p_player_role TEXT DEFAULT 'all_rounder'
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_clean_name TEXT;
BEGIN
    PERFORM check_admin_pin(p_pin);

    v_clean_name := trim(p_name);
    IF v_clean_name IS NULL OR length(v_clean_name) = 0 THEN
        RAISE EXCEPTION 'Player name cannot be empty.';
    END IF;

    UPDATE players 
    SET name = v_clean_name,
        is_active = p_is_active,
        batting_style = COALESCE(p_batting_style, 'right_hand'),
        bowling_hand = COALESCE(p_bowling_hand, 'right_arm'),
        bowling_style = COALESCE(p_bowling_style, 'pace'),
        player_role = COALESCE(p_player_role, 'all_rounder')
    WHERE id = p_player_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Player not found.';
    END IF;

    RETURN TRUE;
END;
$$;

-- Create Match with Squad & Batting Order
CREATE OR REPLACE FUNCTION create_match(
    p_pin TEXT, 
    p_title TEXT, 
    p_date DATE, 
    p_player_ids UUID[]
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_match_id UUID;
    v_player_id UUID;
    v_order INT := 1;
BEGIN
    PERFORM check_admin_pin(p_pin);

    IF p_player_ids IS NULL OR array_length(p_player_ids, 1) < 2 THEN
        RAISE EXCEPTION 'At least 2 players are required for a match.';
    END IF;

    INSERT INTO matches (title, match_date, status)
    VALUES (trim(p_title), COALESCE(p_date, CURRENT_DATE), 'setup')
    RETURNING id INTO v_match_id;

    FOREACH v_player_id IN ARRAY p_player_ids LOOP
        INSERT INTO match_players (match_id, player_id, batting_order, is_present)
        VALUES (v_match_id, v_player_id, v_order, true);
        v_order := v_order + 1;
    END LOOP;

    RETURN v_match_id;
END;
$$;

-- Update Batting Order (takes array of { player_id: UUID, batting_order: INT })
CREATE OR REPLACE FUNCTION update_match_batting_order(
    p_pin TEXT,
    p_match_id UUID,
    p_player_orders JSONB
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    item JSONB;
BEGIN
    PERFORM check_admin_pin(p_pin);

    -- Temporarily negate orders to avoid unique constraint clash during update
    UPDATE match_players 
    SET batting_order = -batting_order 
    WHERE match_id = p_match_id;

    FOR item IN SELECT * FROM jsonb_array_elements(p_player_orders) LOOP
        UPDATE match_players 
        SET batting_order = (item->>'batting_order')::INT
        WHERE match_id = p_match_id AND player_id = (item->>'player_id')::UUID;
    END LOOP;

    RETURN TRUE;
END;
$$;

-- Add Late-Arriving Player Mid-Match
CREATE OR REPLACE FUNCTION add_match_player(
    p_pin TEXT,
    p_match_id UUID,
    p_player_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_max_order INT;
BEGIN
    PERFORM check_admin_pin(p_pin);

    SELECT COALESCE(MAX(batting_order), 0) INTO v_max_order
    FROM match_players
    WHERE match_id = p_match_id;

    INSERT INTO match_players (match_id, player_id, batting_order, is_present)
    VALUES (p_match_id, p_player_id, v_max_order + 1, true)
    ON CONFLICT (match_id, player_id) DO UPDATE
    SET is_present = true;

    RETURN TRUE;
END;
$$;

-- Mark Player Present / Absent Mid-Match
CREATE OR REPLACE FUNCTION set_player_presence(
    p_pin TEXT,
    p_match_id UUID,
    p_player_id UUID,
    p_is_present BOOLEAN
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    PERFORM check_admin_pin(p_pin);

    UPDATE match_players
    SET is_present = p_is_present
    WHERE match_id = p_match_id AND player_id = p_player_id;

    RETURN TRUE;
END;
$$;

-- Start Match
CREATE OR REPLACE FUNCTION start_match(
    p_pin TEXT,
    p_match_id UUID
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_round_id UUID;
BEGIN
    PERFORM check_admin_pin(p_pin);

    UPDATE matches 
    SET status = 'live' 
    WHERE id = p_match_id;

    -- Create Round 1
    INSERT INTO rounds (match_id, round_number, status, started_at)
    VALUES (p_match_id, 1, 'live', NOW())
    ON CONFLICT (match_id, round_number) DO UPDATE
    SET status = 'live'
    RETURNING id INTO v_round_id;

    RETURN v_round_id;
END;
$$;

-- Start Batsman Innings
CREATE OR REPLACE FUNCTION start_innings(
    p_pin TEXT,
    p_match_id UUID,
    p_round_id UUID,
    p_batsman_id UUID
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_existing_active UUID;
    v_seq INT;
    v_innings_id UUID;
BEGIN
    PERFORM check_admin_pin(p_pin);

    -- Check if any innings is currently active (not ended)
    SELECT id INTO v_existing_active
    FROM innings
    WHERE match_id = p_match_id AND ended_at IS NULL
    LIMIT 1;

    IF v_existing_active IS NOT NULL THEN
        RAISE EXCEPTION 'An innings is already active. End or pause it before starting another.';
    END IF;

    -- Determine sequence number
    SELECT COALESCE(MAX(sequence_no), 0) + 1 INTO v_seq
    FROM innings
    WHERE match_id = p_match_id;

    INSERT INTO innings (
        round_id, 
        match_id, 
        batsman_id, 
        started_at, 
        sequence_no
    )
    VALUES (
        p_round_id, 
        p_match_id, 
        p_batsman_id, 
        NOW(), 
        v_seq
    )
    RETURNING id INTO v_innings_id;

    -- Record in undo history
    INSERT INTO undo_history (match_id, action_type, snapshot)
    VALUES (
        p_match_id, 
        'start_innings', 
        jsonb_build_object('innings_id', v_innings_id, 'batsman_id', p_batsman_id, 'round_id', p_round_id)
    );

    RETURN v_innings_id;
END;
$$;

-- Pause Innings (Server-Side Time Calculation)
CREATE OR REPLACE FUNCTION pause_innings(
    p_pin TEXT,
    p_innings_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_match_id UUID;
BEGIN
    PERFORM check_admin_pin(p_pin);

    SELECT match_id INTO v_match_id FROM innings WHERE id = p_innings_id;

    UPDATE innings
    SET paused_at = NOW()
    WHERE id = p_innings_id AND ended_at IS NULL AND paused_at IS NULL;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Innings cannot be paused (already paused or ended).';
    END IF;

    INSERT INTO undo_history (match_id, action_type, snapshot)
    VALUES (v_match_id, 'pause_innings', jsonb_build_object('innings_id', p_innings_id));

    RETURN TRUE;
END;
$$;

-- Resume Innings
CREATE OR REPLACE FUNCTION resume_innings(
    p_pin TEXT,
    p_innings_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_paused_at TIMESTAMPTZ;
    v_add_pause INT;
    v_match_id UUID;
BEGIN
    PERFORM check_admin_pin(p_pin);

    SELECT paused_at, match_id INTO v_paused_at, v_match_id
    FROM innings
    WHERE id = p_innings_id AND ended_at IS NULL;

    IF v_paused_at IS NULL THEN
        RAISE EXCEPTION 'Innings is not currently paused.';
    END IF;

    v_add_pause := GREATEST(0, EXTRACT(EPOCH FROM (NOW() - v_paused_at))::INT);

    UPDATE innings
    SET paused_at = NULL,
        paused_total_seconds = paused_total_seconds + v_add_pause
    WHERE id = p_innings_id;

    INSERT INTO undo_history (match_id, action_type, snapshot)
    VALUES (v_match_id, 'resume_innings', jsonb_build_object('innings_id', p_innings_id, 'added_pause', v_add_pause));

    RETURN TRUE;
END;
$$;

-- Record Out
CREATE OR REPLACE FUNCTION record_out(
    p_pin TEXT,
    p_innings_id UUID,
    p_bowler_id UUID,
    p_out_type TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_rec RECORD;
    v_now TIMESTAMPTZ := NOW();
    v_total_paused INT;
    v_duration INT;
    v_match_id UUID;
    v_round_id UUID;
    v_batsman_id UUID;
BEGIN
    PERFORM check_admin_pin(p_pin);

    IF p_out_type NOT IN ('bowled', 'caught') THEN
        RAISE EXCEPTION 'Invalid dismissal type: must be bowled or caught.';
    END IF;

    SELECT * INTO v_rec FROM innings WHERE id = p_innings_id;

    IF v_rec IS NULL THEN
        RAISE EXCEPTION 'Innings not found.';
    END IF;

    IF v_rec.ended_at IS NOT NULL THEN
        RAISE EXCEPTION 'Innings has already ended.';
    END IF;

    IF p_bowler_id = v_rec.batsman_id THEN
        RAISE EXCEPTION 'A batsman cannot be credited as their own dismisser.';
    END IF;

    -- Calculate total paused time
    v_total_paused := v_rec.paused_total_seconds;
    IF v_rec.paused_at IS NOT NULL THEN
        v_total_paused := v_total_paused + GREATEST(0, EXTRACT(EPOCH FROM (v_now - v_rec.paused_at))::INT);
    END IF;

    -- Duration = (now - started_at) - total_paused
    v_duration := GREATEST(0, EXTRACT(EPOCH FROM (v_now - v_rec.started_at))::INT - v_total_paused);

    UPDATE innings
    SET bowler_id = p_bowler_id,
        out_type = p_out_type,
        ended_at = v_now,
        paused_at = NULL,
        paused_total_seconds = v_total_paused,
        duration_seconds = v_duration,
        is_not_out = FALSE
    WHERE id = p_innings_id;

    -- Undo snapshot
    INSERT INTO undo_history (match_id, action_type, snapshot)
    VALUES (
        v_rec.match_id, 
        'record_out', 
        jsonb_build_object(
            'innings_id', p_innings_id,
            'batsman_id', v_rec.batsman_id,
            'bowler_id', p_bowler_id,
            'out_type', p_out_type,
            'duration_seconds', v_duration,
            'started_at', v_rec.started_at,
            'ended_at', v_now
        )
    );

    RETURN jsonb_build_object(
        'innings_id', p_innings_id,
        'duration_seconds', v_duration,
        'out_type', p_out_type
    );
END;
$$;

-- Skip Batsman (moves to end of order if requested)
CREATE OR REPLACE FUNCTION skip_batsman(
    p_pin TEXT,
    p_match_id UUID,
    p_player_id UUID,
    p_move_to_end BOOLEAN
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_max_order INT;
    v_current_order INT;
BEGIN
    PERFORM check_admin_pin(p_pin);

    SELECT batting_order INTO v_current_order 
    FROM match_players 
    WHERE match_id = p_match_id AND player_id = p_player_id;

    IF v_move_to_end THEN
        SELECT COALESCE(MAX(batting_order), 0) INTO v_max_order 
        FROM match_players 
        WHERE match_id = p_match_id;

        IF v_current_order < v_max_order THEN
            -- Shift players between v_current_order and v_max_order down by 1
            UPDATE match_players
            SET batting_order = batting_order - 1
            WHERE match_id = p_match_id 
              AND batting_order > v_current_order 
              AND batting_order <= v_max_order;

            -- Assign max_order to current player
            UPDATE match_players
            SET batting_order = v_max_order
            WHERE match_id = p_match_id AND player_id = p_player_id;
        END IF;
    ELSE
        -- Mark as not present for now
        UPDATE match_players
        SET is_present = false
        WHERE match_id = p_match_id AND player_id = p_player_id;
    END IF;

    RETURN TRUE;
END;
$$;

-- Undo Last Action
CREATE OR REPLACE FUNCTION undo_last_action(
    p_pin TEXT,
    p_match_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_last RECORD;
    v_inn_id UUID;
BEGIN
    PERFORM check_admin_pin(p_pin);

    SELECT * INTO v_last
    FROM undo_history
    WHERE match_id = p_match_id
    ORDER BY created_at DESC
    LIMIT 1;

    IF v_last IS NULL THEN
        RAISE EXCEPTION 'Nothing to undo.';
    END IF;

    v_inn_id := (v_last.snapshot->>'innings_id')::UUID;

    IF v_last.action_type = 'record_out' THEN
        -- Reopen the innings
        UPDATE innings
        SET ended_at = NULL,
            out_type = NULL,
            bowler_id = NULL,
            duration_seconds = NULL,
            is_not_out = FALSE
        WHERE id = v_inn_id;

    ELSIF v_last.action_type = 'start_innings' THEN
        -- Delete the newly created innings
        DELETE FROM innings WHERE id = v_inn_id;

    ELSIF v_last.action_type = 'pause_innings' THEN
        -- Unpause
        UPDATE innings
        SET paused_at = NULL
        WHERE id = v_inn_id;

    ELSIF v_last.action_type = 'resume_innings' THEN
        -- Revert pause duration
        UPDATE innings
        SET paused_at = NOW(),
            paused_total_seconds = GREATEST(0, paused_total_seconds - (v_last.snapshot->>'added_pause')::INT)
        WHERE id = v_inn_id;
    END IF;

    DELETE FROM undo_history WHERE id = v_last.id;

    RETURN jsonb_build_object('success', true, 'undone_action', v_last.action_type);
END;
$$;

-- End Round (Closes active batsman as NOT OUT if any)
CREATE OR REPLACE FUNCTION end_round(
    p_pin TEXT,
    p_round_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_active RECORD;
    v_now TIMESTAMPTZ := NOW();
    v_total_paused INT;
    v_duration INT;
BEGIN
    PERFORM check_admin_pin(p_pin);

    -- Check if someone is currently batting
    SELECT * INTO v_active FROM innings WHERE round_id = p_round_id AND ended_at IS NULL;
    IF v_active IS NOT NULL THEN
        v_total_paused := v_active.paused_total_seconds;
        IF v_active.paused_at IS NOT NULL THEN
            v_total_paused := v_total_paused + GREATEST(0, EXTRACT(EPOCH FROM (v_now - v_active.paused_at))::INT);
        END IF;

        v_duration := GREATEST(0, EXTRACT(EPOCH FROM (v_now - v_active.started_at))::INT - v_total_paused);

        UPDATE innings
        SET ended_at = v_now,
            paused_at = NULL,
            paused_total_seconds = v_total_paused,
            duration_seconds = v_duration,
            is_not_out = TRUE
        WHERE id = v_active.id;
    END IF;

    UPDATE rounds
    SET status = 'completed',
        ended_at = v_now
    WHERE id = p_round_id;

    RETURN TRUE;
END;
$$;

-- Start Next Round
CREATE OR REPLACE FUNCTION start_next_round(
    p_pin TEXT,
    p_match_id UUID
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_cur_max INT;
    v_new_round_id UUID;
BEGIN
    PERFORM check_admin_pin(p_pin);

    SELECT COALESCE(MAX(round_number), 0) INTO v_cur_max
    FROM rounds
    WHERE match_id = p_match_id;

    -- Close any open round
    UPDATE rounds
    SET status = 'completed',
        ended_at = COALESCE(ended_at, NOW())
    WHERE match_id = p_match_id AND status = 'live';

    INSERT INTO rounds (match_id, round_number, status, started_at)
    VALUES (p_match_id, v_cur_max + 1, 'live', NOW())
    RETURNING id INTO v_new_round_id;

    RETURN v_new_round_id;
END;
$$;

-- End Match
CREATE OR REPLACE FUNCTION end_match(
    p_pin TEXT,
    p_match_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_open_round_id UUID;
BEGIN
    PERFORM check_admin_pin(p_pin);

    -- If a round is still live, end it
    SELECT id INTO v_open_round_id FROM rounds WHERE match_id = p_match_id AND status = 'live';
    IF v_open_round_id IS NOT NULL THEN
        PERFORM end_round(p_pin, v_open_round_id);
    END IF;

    UPDATE matches
    SET status = 'completed',
        completed_at = NOW()
    WHERE id = p_match_id;

    RETURN TRUE;
END;
$$;

-- Edit Innings (Admin correction with audit note)
CREATE OR REPLACE FUNCTION edit_innings(
    p_pin TEXT,
    p_innings_id UUID,
    p_bowler_id UUID,
    p_out_type TEXT,
    p_duration_seconds INT,
    p_note TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_old RECORD;
BEGIN
    PERFORM check_admin_pin(p_pin);

    SELECT * INTO v_old FROM innings WHERE id = p_innings_id;
    IF v_old IS NULL THEN
        RAISE EXCEPTION 'Innings not found.';
    END IF;

    IF p_bowler_id = v_old.batsman_id THEN
        RAISE EXCEPTION 'Batsman cannot be their own bowler.';
    END IF;

    UPDATE innings
    SET bowler_id = p_bowler_id,
        out_type = p_out_type,
        duration_seconds = GREATEST(0, p_duration_seconds)
    WHERE id = p_innings_id;

    INSERT INTO audit_logs (action, entity_id, details)
    VALUES (
        'EDIT_INNINGS', 
        p_innings_id, 
        jsonb_build_object(
            'old_bowler_id', v_old.bowler_id,
            'new_bowler_id', p_bowler_id,
            'old_out_type', v_old.out_type,
            'new_out_type', p_out_type,
            'old_duration', v_old.duration_seconds,
            'new_duration', p_duration_seconds,
            'note', p_note,
            'edited_at', NOW()
        )
    );

    RETURN TRUE;
END;
$$;

-- Delete Innings (Admin correction with audit note)
CREATE OR REPLACE FUNCTION delete_innings(
    p_pin TEXT,
    p_innings_id UUID,
    p_note TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_old RECORD;
BEGIN
    PERFORM check_admin_pin(p_pin);

    SELECT * INTO v_old FROM innings WHERE id = p_innings_id;
    IF v_old IS NULL THEN
        RAISE EXCEPTION 'Innings not found.';
    END IF;

    DELETE FROM innings WHERE id = p_innings_id;

    INSERT INTO audit_logs (action, entity_id, details)
    VALUES (
        'DELETE_INNINGS', 
        p_innings_id, 
        jsonb_build_object(
            'deleted_snapshot', row_to_json(v_old),
            'note', p_note,
            'deleted_at', NOW()
        )
    );

    RETURN TRUE;
END;
$$;

-- 7. INITIAL SETTINGS SEED (Default PIN: 1234)
INSERT INTO settings (id, pin_hash)
VALUES (1, crypt('1234', gen_salt('bf', 8)))
ON CONFLICT (id) DO NOTHING;

-- 8. REALTIME REPLICATION ENABLEMENT
-- Enable realtime publication for tables needed in live scoreboard
DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE matches, rounds, innings, match_players;
EXCEPTION WHEN OTHERS THEN
    -- If already added or publication config varies, avoid failing the script
    RAISE NOTICE 'Realtime publication setup note: %', SQLERRM;
END;
$$;


-- Reset all data function
CREATE OR REPLACE FUNCTION reset_all_data(p_pin TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    PERFORM check_admin_pin(p_pin);
    DELETE FROM matches;
    DELETE FROM players;
    DELETE FROM undo_history;
    INSERT INTO audit_logs (action, details)
    VALUES ('RESET_ALL_DATA', jsonb_build_object('timestamp', NOW()));
    RETURN TRUE;
END;
$$;

-- Create and add match player directly mid-match
CREATE OR REPLACE FUNCTION create_and_add_match_player(
    p_pin TEXT,
    p_match_id UUID,
    p_player_name TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_player_id UUID;
    v_max_order INT;
    v_clean_name TEXT;
BEGIN
    PERFORM check_admin_pin(p_pin);

    v_clean_name := trim(p_player_name);
    IF v_clean_name IS NULL OR length(v_clean_name) = 0 THEN
        RAISE EXCEPTION 'Player name cannot be empty.';
    END IF;

    INSERT INTO players (name, is_active)
    VALUES (v_clean_name, true)
    ON CONFLICT (name) DO UPDATE 
    SET is_active = true
    RETURNING id INTO v_player_id;

    SELECT COALESCE(MAX(batting_order), 0) INTO v_max_order
    FROM match_players
    WHERE match_id = p_match_id;

    INSERT INTO match_players (match_id, player_id, batting_order, is_present)
    VALUES (p_match_id, v_player_id, v_max_order + 1, true)
    ON CONFLICT (match_id, player_id) DO UPDATE
    SET is_present = true;

    RETURN v_player_id;
END;
$$;

-- Swap batting order between two players mid-match
CREATE OR REPLACE FUNCTION swap_batting_order(
    p_pin TEXT,
    p_match_id UUID,
    p_player_id_1 UUID,
    p_player_id_2 UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_order_1 INT;
    v_order_2 INT;
BEGIN
    PERFORM check_admin_pin(p_pin);

    SELECT batting_order INTO v_order_1 FROM match_players WHERE match_id = p_match_id AND player_id = p_player_id_1;
    SELECT batting_order INTO v_order_2 FROM match_players WHERE match_id = p_match_id AND player_id = p_player_id_2;

    IF v_order_1 IS NULL OR v_order_2 IS NULL THEN
        RAISE EXCEPTION 'Both players must be in the match.';
    END IF;

    UPDATE match_players SET batting_order = -v_order_1 WHERE match_id = p_match_id AND player_id = p_player_id_1;
    UPDATE match_players SET batting_order = v_order_1 WHERE match_id = p_match_id AND player_id = p_player_id_2;
    UPDATE match_players SET batting_order = v_order_2 WHERE match_id = p_match_id AND player_id = p_player_id_1;

    RETURN TRUE;
END;
$$;
