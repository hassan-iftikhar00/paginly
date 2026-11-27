// Hard limits for uploaded documents. Same for sample docs and "try your own PDF".
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_PDF_PAGES = 30;
export const TEMP_TENANT_TTL_HOURS = 24;

// Below this many characters across the whole PDF we assume it is a scan with no text layer.
export const MIN_TOTAL_TEXT_CHARS = 100;

// Chunking: target size in characters, with a small overlap so answers are not cut at a boundary.
export const CHUNK_TARGET_CHARS = 900;
export const CHUNK_OVERLAP_CHARS = 150;

// Cost kill switch for "try your own PDF": all visitors together, per day.
export const GLOBAL_DAILY_UPLOAD_CAP = 100;

// Admin: sign-in attempts per IP per day, and documents one business may hold.
export const ADMIN_LOGIN_LIMIT = 20;
export const MAX_DOCS_PER_TENANT = 25;
