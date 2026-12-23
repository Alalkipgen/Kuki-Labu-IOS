// Locally stored reader switches that the current reader already honors.
export type ReaderVisibilityKey = 'show_solfa' | 'show_chords' | 'repeat_chorus_full' | 'keep_screen_on' | 'setlist_auto_advance';
export type ReaderVisibility = Record<ReaderVisibilityKey, boolean>;
