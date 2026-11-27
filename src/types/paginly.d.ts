export {};

declare global {
  interface Window {
    // Added by /widget.js once it has loaded.
    Paginly?: {
      open: () => void;
      close: () => void;
      toggle: () => void;
      ask: (question: string) => void;
    };
  }
}
