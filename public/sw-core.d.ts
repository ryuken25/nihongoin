export interface CacheResponseDetails {
  status: number;
  redirected: boolean;
  cacheControl?: string;
  contentType?: string;
  hasSetCookie?: boolean;
}

export type ByteRange =
  | { kind: "none" | "invalid" | "unsatisfiable" }
  | { kind: "range"; start: number; end: number };

export const CACHE_VERSION: string;
export const CACHE_PREFIX: string;
export const CACHE_NAMES: {
  readonly precache: string;
  readonly pages: string;
  readonly static: string;
  readonly assets: string;
  readonly audio: string;
  readonly content: string;
  readonly writing: string;
};
export const AUDIO_CACHE_LIMIT: number;
export const ASSET_CACHE_LIMIT: number;
export const STATIC_CACHE_LIMIT: number;
export const CONTENT_CACHE_LIMIT: number;
export const WRITING_CACHE_LIMIT: number;
export const NAVIGATION_CACHE_DELAY_MS: number;
export function isApiPath(pathname: string): boolean;
export function isBlockedPagePath(pathname: string): boolean;
export function isAllowedPagePath(pathname: string): boolean;
export function isMockMediaPath(pathname: string): boolean;
export function isAudioPath(pathname: string): boolean;
export function isStaticPath(pathname: string): boolean;
export function isExamContentPath(pathname: string): boolean;
export function isWritingDataPath(pathname: string): boolean;
export function isPublicAssetRequest(pathname: string, destination: string): boolean;
export function isRscRequest(hasRscHeader: boolean, search: string): boolean;
export function pageCacheKey(urlString: string): string;
export function canCachePage(pathname: string, response: CacheResponseDetails, isRsc: boolean): boolean;
export function canCacheResource(response: CacheResponseDetails): boolean;
export function canCacheExamContent(pathname: string, response: CacheResponseDetails): boolean;
export function canCacheWritingData(pathname: string, response: CacheResponseDetails): boolean;
export function parseByteRange(header: string | null, size: number): ByteRange;
export function overflowKeys(keys: string[], limit: number): string[];
