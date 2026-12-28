-- ============================================================
-- GitaMala — Seed Data (Idempotent)
-- Run this file AFTER supabase/01_schema.sql.
-- Seeds all 18 Bhagavad-gita chapters (700 verses total) and
-- 3 starter live chant rooms.
-- ============================================================

-- 1. All 18 chapters of Bhagavad-gita As It Is (sum = 700 verses)
insert into public.gita_chapters_meta
  (chapter_number, sanskrit_name, english_title, subtitle, verse_count, order_index)
values
  (1,  'अर्जुनविषादयोगः',        'Arjuna Vishada Yoga',              'The Yoga of Arjuna''s Dejection',                         46, 1),
  (2,  'सांख्ययोगः',             'Sankhya Yoga',                     'The Yoga of Knowledge',                                   72, 2),
  (3,  'कर्मयोगः',              'Karma Yoga',                       'The Yoga of Action',                                      43, 3),
  (4,  'ज्ञानकर्मसंन्यासयोगः',   'Jnana Karma Sannyasa Yoga',        'The Yoga of Renunciation of Action through Knowledge',    42, 4),
  (5,  'कर्मसंन्यासयोगः',       'Karma Sannyasa Yoga',              'The Yoga of Renunciation of Action',                      29, 5),
  (6,  'आत्मसंयमयोगः',         'Atma Samyama Yoga',                'The Yoga of Meditation',                                  47, 6),
  (7,  'ज्ञानविज्ञानयोगः',      'Jnana Vijnana Yoga',               'The Yoga of Knowledge and Realization',                   30, 7),
  (8,  'अक्षरब्रह्मयोगः',        'Akshara Brahma Yoga',              'The Yoga of the Imperishable Absolute',                   28, 8),
  (9,  'राजविद्याराजगुह्ययोगः',  'Raja Vidya Raja Guhya Yoga',       'The Yoga of Royal Knowledge and Royal Secret',            34, 9),
  (10, 'विभूतियोगः',            'Vibhuti Yoga',                     'The Yoga of Divine Opulences',                            42, 10),
  (11, 'विश्वरूपदर्शनयोगः',     'Vishvarupa Darshana Yoga',         'The Yoga of the Vision of the Universal Form',            55, 11),
  (12, 'भक्तियोगः',              'Bhakti Yoga',                      'The Yoga of Devotion',                                    20, 12),
  (13, 'क्षेत्रक्षेत्रज्ञविभागयोगः', 'Kshetra Kshetrajna Vibhaga Yoga', 'The Yoga of the Field and the Knower of the Field',       35, 13),
  (14, 'गुणत्रयविभागयोगः',      'Guna Traya Vibhaga Yoga',          'The Yoga of the Division of the Three Modes',             27, 14),
  (15, 'पुरुषोत्तमयोगः',        'Purushottama Yoga',                'The Yoga of the Supreme Person',                          20, 15),
  (16, 'दैवासुरसम्पद्विभागयोगः', 'Daiva Asura Sampad Vibhaga Yoga',  'The Yoga of the Division between Divine and Demoniac',    24, 16),
  (17, 'श्रद्धात्रयविभागयोगः',   'Shraddha Traya Vibhaga Yoga',      'The Yoga of the Three Divisions of Faith',                28, 17),
  (18, 'मोक्षसंन्यासयोगः',      'Moksha Sannyasa Yoga',             'The Yoga of Renunciation for Liberation',                 78, 18)
on conflict (chapter_number) do nothing;

-- 2. Starter Chant Rooms (audio_url stays null until you attach a licensed stream)
insert into public.chant_rooms
  (name, slug, description, audio_url, is_active, current_round, settings, started_at)
values
  (
    'Maṅgala Ārati Global Room',
    'mangala-arati-global',
    'Quiet early-morning global gathering at a steady traditional pace.',
    null,
    true,
    1,
    '{"beads_per_round":108,"playback_speed":1.0,"auto_pace_seconds":5.5}'::jsonb,
    now()
  ),
  (
    '16-Round Steady Saṅkalpa',
    '16-round-sankalpa',
    'Focused companion room for devotees completing their daily 16-round vow.',
    null,
    true,
    4,
    '{"beads_per_round":108,"playback_speed":1.05,"auto_pace_seconds":4.8}'::jsonb,
    now()
  ),
  (
    'Slow Beginner Pace (0.8×)',
    'slow-beginner-pace',
    'Unrushed, attentive pronunciation pace ideal for learning or meditative rounds.',
    null,
    true,
    1,
    '{"beads_per_round":108,"playback_speed":0.8,"auto_pace_seconds":7.2}'::jsonb,
    now()
  )
on conflict (slug) do nothing;
