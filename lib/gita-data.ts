import { APP_CONFIG } from "./app-config";

export type GitaVerseStatus = "not_started" | "read" | "studied" | "memorized";

export type ChapterNumber =
  | 1
  | 2
  | 3
  | 4
  | 5
  | 6
  | 7
  | 8
  | 9
  | 10
  | 11
  | 12
  | 13
  | 14
  | 15
  | 16
  | 17
  | 18;

export interface GitaChapter {
  readonly chapter: ChapterNumber;
  readonly sanskritName: string;
  readonly iastName: string;
  readonly englishTitle: string;
  readonly verseCount: number;
}

export const GITA_CHAPTERS: readonly GitaChapter[] = [
  {
    chapter: 1,
    sanskritName: "अर्जुनविषादयोगः",
    iastName: "Arjuna-viṣāda-yoga",
    englishTitle: "Observing the Armies on the Battlefield of Kurukṣetra",
    verseCount: 46,
  },
  {
    chapter: 2,
    sanskritName: "सांख्ययोगः",
    iastName: "Sāṅkhya-yoga",
    englishTitle: "Contents of the Gītā Summarized",
    verseCount: 72,
  },
  {
    chapter: 3,
    sanskritName: "कर्मयोगः",
    iastName: "Karma-yoga",
    englishTitle: "Karma-yoga",
    verseCount: 43,
  },
  {
    chapter: 4,
    sanskritName: "ज्ञानकर्मसंन्यासयोगः",
    iastName: "Jñāna-karma-sannyāsa-yoga",
    englishTitle: "Transcendental Knowledge",
    verseCount: 42,
  },
  {
    chapter: 5,
    sanskritName: "कर्मसंन्यासयोगः",
    iastName: "Karma-sannyāsa-yoga",
    englishTitle: "Karma-yoga — Action in Kṛṣṇa Consciousness",
    verseCount: 29,
  },
  {
    chapter: 6,
    sanskritName: "आत्मसंयमयोगः",
    iastName: "Ātma-saṁyama-yoga",
    englishTitle: "Dhyāna-yoga",
    verseCount: 47,
  },
  {
    chapter: 7,
    sanskritName: "ज्ञानविज्ञानयोगः",
    iastName: "Jñāna-vijñāna-yoga",
    englishTitle: "Knowledge of the Absolute",
    verseCount: 30,
  },
  {
    chapter: 8,
    sanskritName: "अक्षरब्रह्मयोगः",
    iastName: "Akṣara-brahma-yoga",
    englishTitle: "Attaining the Supreme",
    verseCount: 28,
  },
  {
    chapter: 9,
    sanskritName: "राजविद्याराजगुह्ययोगः",
    iastName: "Rāja-vidyā-rāja-guhya-yoga",
    englishTitle: "The Most Confidential Knowledge",
    verseCount: 34,
  },
  {
    chapter: 10,
    sanskritName: "विभूतियोगः",
    iastName: "Vibhūti-yoga",
    englishTitle: "The Opulence of the Absolute",
    verseCount: 42,
  },
  {
    chapter: 11,
    sanskritName: "विश्वरूपदर्शनयोगः",
    iastName: "Viśvarūpa-darśana-yoga",
    englishTitle: "The Universal Form",
    verseCount: 55,
  },
  {
    chapter: 12,
    sanskritName: "भक्तियोगः",
    iastName: "Bhakti-yoga",
    englishTitle: "Devotional Service",
    verseCount: 20,
  },
  {
    chapter: 13,
    sanskritName: "क्षेत्रक्षेत्रज्ञविभागयोगः",
    iastName: "Kṣetra-kṣetrajña-vibhāga-yoga",
    englishTitle: "Nature, the Enjoyer and Consciousness",
    verseCount: 35,
  },
  {
    chapter: 14,
    sanskritName: "गुणत्रयविभागयोगः",
    iastName: "Guṇa-traya-vibhāga-yoga",
    englishTitle: "The Three Modes of Material Nature",
    verseCount: 27,
  },
  {
    chapter: 15,
    sanskritName: "पुरुषोत्तमयोगः",
    iastName: "Puruṣottama-yoga",
    englishTitle: "The Yoga of the Supreme Person",
    verseCount: 20,
  },
  {
    chapter: 16,
    sanskritName: "दैवासुरसम्पद्विभागयोगः",
    iastName: "Daivāsura-sampad-vibhāga-yoga",
    englishTitle: "The Divine and Demoniac Natures",
    verseCount: 24,
  },
  {
    chapter: 17,
    sanskritName: "श्रद्धात्रयविभागयोगः",
    iastName: "Śraddhā-traya-vibhāga-yoga",
    englishTitle: "The Divisions of Faith",
    verseCount: 28,
  },
  {
    chapter: 18,
    sanskritName: "मोक्षसंन्यासयोगः",
    iastName: "Mokṣa-sannyāsa-yoga",
    englishTitle: "Conclusion — The Perfection of Renunciation",
    verseCount: 78,
  },
] as const;

export const TOTAL_GITA_VERSES = GITA_CHAPTERS.reduce(
  (sum, ch) => sum + ch.verseCount,
  0
); // 700

export const GITA_VERSE_COUNTS: Readonly<Record<ChapterNumber, number>> =
  GITA_CHAPTERS.reduce((acc, ch) => {
    acc[ch.chapter] = ch.verseCount;
    return acc;
  }, {} as Record<ChapterNumber, number>);

export const VERSE_STATUS_META: Readonly<
  Record<
    GitaVerseStatus,
    { label: string; shortLabel: string; rank: number; badgeClass: string }
  >
> = {
  not_started: {
    label: "Not Started",
    shortLabel: "Pending",
    rank: 0,
    badgeClass: "border-temple-divider text-ink-muted bg-transparent",
  },
  read: {
    label: "Read",
    shortLabel: "Read",
    rank: 1,
    badgeClass: "border-temple-cobalt/60 text-temple-celestial bg-temple-cobalt/15",
  },
  studied: {
    label: "Studied Purport",
    shortLabel: "Studied",
    rank: 2,
    badgeClass: "border-temple-teal/70 text-temple-teal bg-temple-teal/15",
  },
  memorized: {
    label: "Memorized",
    shortLabel: "Memorized",
    rank: 3,
    badgeClass: "border-temple-emerald/70 text-temple-emerald bg-temple-emerald/15",
  },
} as const;

export function getGitaChapter(chapter: number): GitaChapter | undefined {
  return GITA_CHAPTERS.find((item) => item.chapter === chapter);
}

/**
 * Generates individual verse IDs ("1.1" ... "1.46") for a chapter.
 * Grouped ranges (e.g. "1.16-18") remain supported as custom string keys in DB.
 */
export function generateChapterVerseIds(chapter: ChapterNumber): string[] {
  const count = GITA_VERSE_COUNTS[chapter];
  return Array.from({ length: count }, (_, idx) => `${chapter}.${idx + 1}`);
}

/**
 * Parses "2.13" or "1.16-18" safely into chapter + verse segment.
 */
export function parseVerseId(verseId: string): {
  chapter: number;
  verseSegment: string;
} | null {
  const trimmed = verseId.trim();
  const match = /^(\d{1,2})\.(\d+(?:-\d+)?)$/.exec(trimmed);
  if (!match) return null;

  const chapter = Number(match[1]);
  if (chapter < 1 || chapter > 18) return null;

  return { chapter, verseSegment: match[2] };
}

/**
 * Builds an outbound copyright-safe Vedabase link.
 * Accepts either a bare verse ("13", 13, "16-18") or a full verse ID ("2.13", "1.16-18").
 */
export function buildVedabaseUrl(
  chapter: number,
  verse: string | number
): string {
  const base = APP_CONFIG.vedabaseBaseUrl.replace(/\/+$/, "");
  const raw = String(verse).trim();
  const chapterPrefix = `${chapter}.`;
  const verseSlug = raw.startsWith(chapterPrefix)
    ? raw.slice(chapterPrefix.length)
    : raw;

  return `${base}/${chapter}/${encodeURIComponent(verseSlug).replace(/%2D/g, "-")}/`;
}
