/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_TASKLY_EDITION?: 'public' | 'creator';
  readonly VITE_TASKLY_EDITION?: 'public' | 'creator';
  readonly VITE_GITHUB_REPOSITORY?: string;
  readonly VITE_APP_VERSION_CODE?: string;
  readonly VITE_APP_VERSION_NAME?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
