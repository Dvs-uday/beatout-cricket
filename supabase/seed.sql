-- ==============================================================================
-- BEATOUT CRICKET SEED DATA
-- 22 Sample Players + 1 Complete Sample Match with 2 Rounds
-- ==============================================================================

-- 1. Insert 22 Players
INSERT INTO players (id, name, is_active) VALUES
    ('11111111-1111-1111-1111-000000000001', 'Rahul Dravid (RD)', true),
    ('11111111-1111-1111-1111-000000000002', 'Amit Sharma', true),
    ('11111111-1111-1111-1111-000000000003', 'Vikram Malhotra', true),
    ('11111111-1111-1111-1111-000000000004', 'Suresh Raina', true),
    ('11111111-1111-1111-1111-000000000005', 'Karthik Raja', true),
    ('11111111-1111-1111-1111-000000000006', 'Deepak Verma', true),
    ('11111111-1111-1111-1111-000000000007', 'Manoj Kumar', true),
    ('11111111-1111-1111-1111-000000000008', 'Rohan Mehta', true),
    ('11111111-1111-1111-1111-000000000009', 'Naveen Reddy', true),
    ('11111111-1111-1111-1111-000000000010', 'Pradeep Singh', true),
    ('11111111-1111-1111-1111-000000000011', 'Arjun Kapoor', true),
    ('11111111-1111-1111-1111-000000000012', 'Gaurav Joshi', true),
    ('11111111-1111-1111-1111-000000000013', 'Harish Nair', true),
    ('11111111-1111-1111-1111-000000000014', 'Chetan Patel', true),
    ('11111111-1111-1111-1111-000000000015', 'Nitin Gadkari', true),
    ('11111111-1111-1111-1111-000000000016', 'Varun Dhawan', true),
    ('11111111-1111-1111-1111-000000000017', 'Tarun Tejpal', true),
    ('11111111-1111-1111-1111-000000000018', 'Pawan Kalyan', true),
    ('11111111-1111-1111-1111-000000000019', 'Ravi Shastri', true),
    ('11111111-1111-1111-1111-000000000020', 'Ashok Kumar', true),
    ('11111111-1111-1111-1111-000000000021', 'Anand Mahindra', true),
    ('11111111-1111-1111-1111-000000000022', 'Sunil Gavaskar', true)
ON CONFLICT (name) DO NOTHING;

-- 2. Sample Completed Weekend Match: "Weekend Smashers #1"
INSERT INTO matches (id, match_date, title, status, created_at, completed_at)
VALUES (
    'aaaaaaaa-aaaa-aaaa-aaaa-000000000001',
    CURRENT_DATE - INTERVAL '6 days',
    'Weekend Cup #1 (Sunday Bash)',
    'completed',
    NOW() - INTERVAL '6 days',
    NOW() - INTERVAL '6 days' + INTERVAL '3 hours'
)
ON CONFLICT DO NOTHING;

-- Squad for Match 1 (first 10 players for sample data brevity)
INSERT INTO match_players (match_id, player_id, batting_order, is_present)
VALUES
    ('aaaaaaaa-aaaa-aaaa-aaaa-000000000001', '11111111-1111-1111-1111-000000000001', 1, true),
    ('aaaaaaaa-aaaa-aaaa-aaaa-000000000001', '11111111-1111-1111-1111-000000000002', 2, true),
    ('aaaaaaaa-aaaa-aaaa-aaaa-000000000001', '11111111-1111-1111-1111-000000000003', 3, true),
    ('aaaaaaaa-aaaa-aaaa-aaaa-000000000001', '11111111-1111-1111-1111-000000000004', 4, true),
    ('aaaaaaaa-aaaa-aaaa-aaaa-000000000001', '11111111-1111-1111-1111-000000000005', 5, true),
    ('aaaaaaaa-aaaa-aaaa-aaaa-000000000001', '11111111-1111-1111-1111-000000000006', 6, true),
    ('aaaaaaaa-aaaa-aaaa-aaaa-000000000001', '11111111-1111-1111-1111-000000000007', 7, true),
    ('aaaaaaaa-aaaa-aaaa-aaaa-000000000001', '11111111-1111-1111-1111-000000000008', 8, true),
    ('aaaaaaaa-aaaa-aaaa-aaaa-000000000001', '11111111-1111-1111-1111-000000000009', 9, true),
    ('aaaaaaaa-aaaa-aaaa-aaaa-000000000001', '11111111-1111-1111-1111-000000000010', 10, true)
ON CONFLICT DO NOTHING;

-- Round 1
INSERT INTO rounds (id, match_id, round_number, status, started_at, ended_at)
VALUES (
    'bbbbbbbb-bbbb-bbbb-bbbb-000000000001',
    'aaaaaaaa-aaaa-aaaa-aaaa-000000000001',
    1,
    'completed',
    NOW() - INTERVAL '6 days',
    NOW() - INTERVAL '6 days' + INTERVAL '45 minutes'
)
ON CONFLICT DO NOTHING;

-- Round 1 Innings (Survival times in seconds)
INSERT INTO innings (round_id, match_id, batsman_id, bowler_id, out_type, started_at, ended_at, duration_seconds, sequence_no)
VALUES
    ('bbbbbbbb-bbbb-bbbb-bbbb-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-000000000001', '11111111-1111-1111-1111-000000000001', '11111111-1111-1111-1111-000000000002', 'bowled', NOW() - INTERVAL '6 days', NOW() - INTERVAL '6 days' + INTERVAL '345 seconds', 345, 1),
    ('bbbbbbbb-bbbb-bbbb-bbbb-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-000000000001', '11111111-1111-1111-1111-000000000002', '11111111-1111-1111-1111-000000000003', 'caught', NOW() - INTERVAL '6 days' + INTERVAL '350 seconds', NOW() - INTERVAL '6 days' + INTERVAL '470 seconds', 120, 2),
    ('bbbbbbbb-bbbb-bbbb-bbbb-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-000000000001', '11111111-1111-1111-1111-000000000003', '11111111-1111-1111-1111-000000000001', 'bowled', NOW() - INTERVAL '6 days' + INTERVAL '480 seconds', NOW() - INTERVAL '6 days' + INTERVAL '1020 seconds', 540, 3),
    ('bbbbbbbb-bbbb-bbbb-bbbb-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-000000000001', '11111111-1111-1111-1111-000000000004', '11111111-1111-1111-1111-000000000001', 'caught', NOW() - INTERVAL '6 days' + INTERVAL '1030 seconds', NOW() - INTERVAL '6 days' + INTERVAL '1240 seconds', 210, 4),
    ('bbbbbbbb-bbbb-bbbb-bbbb-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-000000000001', '11111111-1111-1111-1111-000000000005', '11111111-1111-1111-1111-000000000006', 'bowled', NOW() - INTERVAL '6 days' + INTERVAL '1250 seconds', NOW() - INTERVAL '6 days' + INTERVAL '1670 seconds', 420, 5),
    ('bbbbbbbb-bbbb-bbbb-bbbb-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-000000000001', '11111111-1111-1111-1111-000000000006', '11111111-1111-1111-1111-000000000002', 'bowled', NOW() - INTERVAL '6 days' + INTERVAL '1680 seconds', NOW() - INTERVAL '6 days' + INTERVAL '1770 seconds', 90, 6),
    ('bbbbbbbb-bbbb-bbbb-bbbb-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-000000000001', '11111111-1111-1111-1111-000000000007', '11111111-1111-1111-1111-000000000002', 'caught', NOW() - INTERVAL '6 days' + INTERVAL '1780 seconds', NOW() - INTERVAL '6 days' + INTERVAL '2090 seconds', 310, 7),
    ('bbbbbbbb-bbbb-bbbb-bbbb-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-000000000001', '11111111-1111-1111-1111-000000000008', '11111111-1111-1111-1111-000000000005', 'bowled', NOW() - INTERVAL '6 days' + INTERVAL '2100 seconds', NOW() - INTERVAL '6 days' + INTERVAL '2280 seconds', 180, 8),
    ('bbbbbbbb-bbbb-bbbb-bbbb-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-000000000001', '11111111-1111-1111-1111-000000000009', '11111111-1111-1111-1111-000000000003', 'bowled', NOW() - INTERVAL '6 days' + INTERVAL '2290 seconds', NOW() - INTERVAL '6 days' + INTERVAL '2550 seconds', 260, 9),
    ('bbbbbbbb-bbbb-bbbb-bbbb-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-000000000001', '11111111-1111-1111-1111-000000000010', '11111111-1111-1111-1111-000000000002', 'bowled', NOW() - INTERVAL '6 days' + INTERVAL '2560 seconds', NOW() - INTERVAL '6 days' + INTERVAL '2700 seconds', 140, 10)
ON CONFLICT DO NOTHING;

-- Round 2
INSERT INTO rounds (id, match_id, round_number, status, started_at, ended_at)
VALUES (
    'bbbbbbbb-bbbb-bbbb-bbbb-000000000002',
    'aaaaaaaa-aaaa-aaaa-aaaa-000000000001',
    2,
    'completed',
    NOW() - INTERVAL '6 days' + INTERVAL '50 minutes',
    NOW() - INTERVAL '6 days' + INTERVAL '100 minutes'
)
ON CONFLICT DO NOTHING;

-- Round 2 Innings
INSERT INTO innings (round_id, match_id, batsman_id, bowler_id, out_type, started_at, ended_at, duration_seconds, sequence_no)
VALUES
    ('bbbbbbbb-bbbb-bbbb-bbbb-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-000000000001', '11111111-1111-1111-1111-000000000001', '11111111-1111-1111-1111-000000000004', 'bowled', NOW() - INTERVAL '6 days' + INTERVAL '50 minutes', NOW() - INTERVAL '6 days' + INTERVAL '58 minutes', 480, 11),
    ('bbbbbbbb-bbbb-bbbb-bbbb-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-000000000001', '11111111-1111-1111-1111-000000000002', '11111111-1111-1111-1111-000000000001', 'caught', NOW() - INTERVAL '6 days' + INTERVAL '59 minutes', NOW() - INTERVAL '6 days' + INTERVAL '62 minutes', 180, 12),
    ('bbbbbbbb-bbbb-bbbb-bbbb-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-000000000001', '11111111-1111-1111-1111-000000000003', '11111111-1111-1111-1111-000000000002', 'bowled', NOW() - INTERVAL '6 days' + INTERVAL '63 minutes', NOW() - INTERVAL '6 days' + INTERVAL '69 minutes', 360, 13),
    ('bbbbbbbb-bbbb-bbbb-bbbb-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-000000000001', '11111111-1111-1111-1111-000000000004', '11111111-1111-1111-1111-000000000002', 'bowled', NOW() - INTERVAL '6 days' + INTERVAL '70 minutes', NOW() - INTERVAL '6 days' + INTERVAL '77 minutes', 420, 14),
    ('bbbbbbbb-bbbb-bbbb-bbbb-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-000000000001', '11111111-1111-1111-1111-000000000005', '11111111-1111-1111-1111-000000000001', 'bowled', NOW() - INTERVAL '6 days' + INTERVAL '78 minutes', NOW() - INTERVAL '6 days' + INTERVAL '83 minutes', 300, 15),
    ('bbbbbbbb-bbbb-bbbb-bbbb-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-000000000001', '11111111-1111-1111-1111-000000000006', '11111111-1111-1111-1111-000000000007', 'caught', NOW() - INTERVAL '6 days' + INTERVAL '84 minutes', NOW() - INTERVAL '6 days' + INTERVAL '86 minutes', 120, 16),
    ('bbbbbbbb-bbbb-bbbb-bbbb-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-000000000001', '11111111-1111-1111-1111-000000000007', '11111111-1111-1111-1111-000000000003', 'bowled', NOW() - INTERVAL '6 days' + INTERVAL '87 minutes', NOW() - INTERVAL '6 days' + INTERVAL '91 minutes', 240, 17),
    ('bbbbbbbb-bbbb-bbbb-bbbb-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-000000000001', '11111111-1111-1111-1111-000000000008', '11111111-1111-1111-1111-000000000002', 'bowled', NOW() - INTERVAL '6 days' + INTERVAL '92 minutes', NOW() - INTERVAL '6 days' + INTERVAL '94 minutes', 120, 18),
    ('bbbbbbbb-bbbb-bbbb-bbbb-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-000000000001', '11111111-1111-1111-1111-000000000009', '11111111-1111-1111-1111-000000000001', 'caught', NOW() - INTERVAL '6 days' + INTERVAL '95 minutes', NOW() - INTERVAL '6 days' + INTERVAL '98 minutes', 180, 19),
    ('bbbbbbbb-bbbb-bbbb-bbbb-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-000000000001', '11111111-1111-1111-1111-000000000010', '11111111-1111-1111-1111-000000000002', 'bowled', NOW() - INTERVAL '6 days' + INTERVAL '98 minutes', NOW() - INTERVAL '6 days' + INTERVAL '100 minutes', 120, 20)
ON CONFLICT DO NOTHING;

-- ==============================================================================
-- INSTRUCTIONS TO RESET / DELETE SEED DATA:
--
-- To remove ONLY test match data and keep players:
--   DELETE FROM matches WHERE id = 'aaaaaaaa-aaaa-aaaa-aaaa-000000000001';
--
-- To remove all seed players and their matches completely:
--   DELETE FROM matches WHERE id = 'aaaaaaaa-aaaa-aaaa-aaaa-000000000001';
--   DELETE FROM players WHERE id IN (
--     '11111111-1111-1111-1111-000000000001', '11111111-1111-1111-1111-000000000002',
--     '11111111-1111-1111-1111-000000000003', '11111111-1111-1111-1111-000000000004',
--     '11111111-1111-1111-1111-000000000005', '11111111-1111-1111-1111-000000000006',
--     '11111111-1111-1111-1111-000000000007', '11111111-1111-1111-1111-000000000008',
--     '11111111-1111-1111-1111-000000000009', '11111111-1111-1111-1111-000000000010',
--     '11111111-1111-1111-1111-000000000011', '11111111-1111-1111-1111-000000000012',
--     '11111111-1111-1111-1111-000000000013', '11111111-1111-1111-1111-000000000014',
--     '11111111-1111-1111-1111-000000000015', '11111111-1111-1111-1111-000000000016',
--     '11111111-1111-1111-1111-000000000017', '11111111-1111-1111-1111-000000000018',
--     '11111111-1111-1111-1111-000000000019', '11111111-1111-1111-1111-000000000020',
--     '11111111-1111-1111-1111-000000000021', '11111111-1111-1111-1111-000000000022'
--   );
-- ==============================================================================
