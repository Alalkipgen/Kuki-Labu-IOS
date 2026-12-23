export interface ReaderLocalSettings { duration: number; delay: number; background: number; layout: string }
export type ReaderLocalKey = keyof ReaderLocalSettings;
export const READER_LAYOUTS = ['CARDED', 'BOOK_PAGE', 'CENTERED', 'SPOTIFY_FULL', 'APPLE_GLOW', 'SPLIT_CARDS', 'MINIMAL_ZEN', 'EDITORIAL_DROP', 'STAGE_PRO', 'MANUSCRIPT'] as const;
