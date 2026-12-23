// The pinned Android release is reported in About; licence texts are bundled for offline use.
import lock from '../../upstream.lock.json';
import apache from '../licences/apache.txt?raw';
import ofl from '../licences/ofl.txt?raw';
import svelte from '../licences/svelte.txt?raw';
import fflate from '../licences/fflate.txt?raw';
export const androidVersion = lock.androidVersion;
export const licenceTexts = { apache, ofl, svelte, fflate } as const;
export type Licence = keyof typeof licenceTexts;
