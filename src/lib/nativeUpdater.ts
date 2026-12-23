import { registerPlugin } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';
import type { AppVersion } from './updateManifest';

export interface DownloadProgress {
  downloadedBytes: number;
  totalBytes: number;
  percent: number;
}

interface DownloadResult {
  sha256: string;
  sizeBytes: number;
}

interface InstallResult {
  permissionRequired: boolean;
}

export interface NativeUpdaterPlugin {
  getAppVersion(): Promise<AppVersion>;
  fetchManifest(options: { url: string }): Promise<{ body: string }>;
  downloadAndVerify(options: { url: string; sha256: string }): Promise<DownloadResult>;
  isInstallAllowed(): Promise<{ allowed: boolean }>;
  openInstallSettings(): Promise<void>;
  installVerifiedApk(options: { sha256: string }): Promise<InstallResult>;
  addListener(
    eventName: 'downloadProgress',
    listenerFunc: (progress: DownloadProgress) => void
  ): Promise<PluginListenerHandle>;
}

export const NativeUpdater = registerPlugin<NativeUpdaterPlugin>('TasklyUpdater');
