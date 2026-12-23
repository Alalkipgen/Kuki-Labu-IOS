// Locally stored reader switches that the current reader already honors.
export type ReaderVisibilityKey = 'show_solfa' | 'repeat_chorus_full' | 'keep_screen_on';
export type ReaderVisibility = Record<ReaderVisibilityKey, boolean>;
