// ReaderScreen.kt: Spotify Full page colors; an explicit reader tint takes precedence.
import type { ReaderBackground } from './readerBackground.ts';

const spotify: ReaderBackground = {
  canvas: 'linear-gradient(#1E3A8A, #172554, #0F172A)',
  text: '#F8FAFC', accent: '#93C5FD', meta: 'rgba(203, 213, 225, 0.8)',
  chorus: 'rgba(255, 255, 255, 0.12)',
};
export function readerLayoutBackground(layout: string, tint: ReaderBackground | null): ReaderBackground | null {
  return tint ?? (layout === 'SPOTIFY_FULL' ? spotify : null);
}
