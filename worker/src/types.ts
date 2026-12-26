// @sdd BR-WORKER-03

export interface R2HttpMetadata {
  contentType?: string;
  cacheControl?: string;
}

export interface R2ObjectLike {
  readonly key: string;
  readonly size: number;
  readonly httpMetadata?: R2HttpMetadata;
  arrayBuffer(): Promise<ArrayBuffer>;
}

export interface R2BucketBinding {
  get(key: string): Promise<R2ObjectLike | null>;
  put(
    key: string,
    value: ArrayBuffer | Uint8Array | ReadableStream | string,
    options?: { httpMetadata?: R2HttpMetadata }
  ): Promise<R2ObjectLike | null>;
  delete(key: string): Promise<void>;
}

export interface StaticAssetsBinding {
  fetch(request: Request): Promise<Response>;
}

export interface WorkerEnv {
  FIREBASE_PROJECT_ID: string;
  ADMIN_EMAIL?: string;
  ALLOWED_ORIGINS?: string;
  DEEPSEEK_API_KEY?: string;
  VISION_API_KEY?: string;
  WARDROBE_BUCKET?: R2BucketBinding;
  ASSETS?: StaticAssetsBinding;
}

export interface AuthorizedUser {
  uid: string;
  role: "admin" | "user";
  status: "approved";
}

export interface UserAccessRecord {
  role: "admin" | "user";
  status: "pending" | "approved" | "rejected";
}

export interface AuthFailure {
  status: 401 | 403;
  code:
    | "MISSING_TOKEN"
    | "INVALID_TOKEN"
    | "EXPIRED_TOKEN"
    | "USER_NOT_APPROVED"
    | "ADMIN_REQUIRED";
  message: string;
}

export type AuthVerificationResult =
  | { readonly ok: true; readonly user: AuthorizedUser }
  | { readonly ok: false; readonly error: AuthFailure };
