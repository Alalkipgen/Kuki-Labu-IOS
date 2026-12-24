declare module '*?raw' { const text: string; export default text; }
declare module 'virtual:kl-specs' {
  const specs: Record<string, import('./theme/css.ts').ThemeSpec & { dock: import('./theme/css.ts').Shape }>;
  export default specs;
}
