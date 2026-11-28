-- Migration: Add player batting style, bowling hand, bowling style, and player role
ALTER TABLE players 
ADD COLUMN IF NOT EXISTS batting_style TEXT DEFAULT 'right_hand',
ADD COLUMN IF NOT EXISTS bowling_hand TEXT DEFAULT 'right_arm',
ADD COLUMN IF NOT EXISTS bowling_style TEXT DEFAULT 'pace',
ADD COLUMN IF NOT EXISTS player_role TEXT DEFAULT 'all_rounder';

-- Update / Replace update_player RPC to support the new attributes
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

-- Also update add_player to optionally support the attributes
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
