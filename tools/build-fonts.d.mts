export declare const FONT_DIR: string;
export declare const FAMILIES: string[];
export declare const WEIGHTS: Record<'regular' | 'medium' | 'semibold' | 'bold', number>;
export declare const FILES: string[];
export declare const glyphText: () => string;
export declare function buildFonts(): Promise<void>;
