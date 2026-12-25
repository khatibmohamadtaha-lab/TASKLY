import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Capacitor } from '@capacitor/core';
import { NativeUpdater } from './nativeUpdater';
import type { DownloadProgress } from './nativeUpdater';
import { isUpdateAvailable, parseUpdateManifest } from './updateManifest';
import type { AppVersion, UpdateManifest } from './updateManifest';
import { TASKLY_RELEASE_MANIFEST_URL, TASKLY_SUPABASE_PUBLISHABLE_KEY } from './supabase';
const LAST_CHECK_KEY='taskly_update_last_check_v1';
const AUTO_CHECK_INTERVAL_MS=24*60*60*1000;
interface UpdateContextValue {
 isAndroid:boolean; repositoryConfigured:boolean; currentVersion:AppVersion; manifest:UpdateManifest|null;
 hasChecked:boolean; checking:boolean; lastChecked:string|null; error:string|null; downloading:boolean;
 downloadProgress:DownloadProgress|null; downloaded:boolean; installPermissionRequired:boolean;
 checkForUpdates:()=>Promise<void>; downloadUpdate:()=>Promise<void>; installUpdate:()=>Promise<void>; openInstallSettings:()=>Promise<void>;
}
const UpdateContext=createContext<UpdateContextValue|null>(null);
const repository=import.meta.env.VITE_GITHUB_REPOSITORY?.trim()||'khatibmohamadtaha-lab/TASKLY';
const repositoryConfigured=/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository);
const isAndroid=Capacitor.getPlatform()==='android';
const fallbackVersion:AppVersion={versionCode:Number(import.meta.env.VITE_APP_VERSION_CODE)||2,versionName:import.meta.env.VITE_APP_VERSION_NAME||'1.1.0'};
function errorMessage(error:unknown):string{return error instanceof Error&&error.message?error.message:String(error);}
function readLastCheck():number{const raw=window.localStorage.getItem(LAST_CHECK_KEY);if(raw===null)return 0;const n=Number(raw);if(!Number.isFinite(n)||n<0){window.localStorage.removeItem(LAST_CHECK_KEY);return 0;}return n;}
export function UpdateProvider({children}:{children:ReactNode}){
 const [currentVersion,setCurrentVersion]=useState(fallbackVersion),[manifest,setManifest]=useState<UpdateManifest|null>(null),[hasChecked,setHasChecked]=useState(false),[checking,setChecking]=useState(false),[lastChecked,setLastChecked]=useState<string|null>(null),[error,setError]=useState<string|null>(null),[downloading,setDownloading]=useState(false),[downloadProgress,setDownloadProgress]=useState<DownloadProgress|null>(null),[downloaded,setDownloaded]=useState(false),[installPermissionRequired,setInstallPermissionRequired]=useState(false);
 const checkForUpdates=useCallback(async()=>{
  if(!isAndroid||!repositoryConfigured)return;
  setChecking(true);setError(null);setManifest(null);setDownloaded(false);setDownloadProgress(null);
  try{
   window.localStorage.setItem(LAST_CHECK_KEY,String(Date.now()));
   const version=await NativeUpdater.getAppVersion();
   const response=await NativeUpdater.fetchManifest({url:TASKLY_RELEASE_MANIFEST_URL,apiKey:TASKLY_SUPABASE_PUBLISHABLE_KEY});
   const payload: unknown = JSON.parse(response.body);
   if (payload && typeof payload === 'object' && !Array.isArray(payload) && 'release' in payload && (payload as {release:unknown}).release === null) {
    setCurrentVersion(version);setManifest(null);setLastChecked(new Date().toISOString());setHasChecked(true);return;
   }
   const latest=parseUpdateManifest(response.body,repository);
   setCurrentVersion(version);setManifest(isUpdateAvailable(version.versionCode,latest)?latest:null);
   setLastChecked(new Date().toISOString());setHasChecked(true);
  }catch(e){setError(errorMessage(e));setHasChecked(true);}finally{setChecking(false);}
 },[]);
 const downloadUpdate=useCallback(async()=>{
  if(!isAndroid||!manifest)return;setDownloading(true);setError(null);setDownloadProgress({downloadedBytes:0,totalBytes:0,percent:-1});
  let listener;
  try{listener=await NativeUpdater.addListener('downloadProgress',setDownloadProgress);const result=await NativeUpdater.downloadAndVerify({url:manifest.apkUrl,sha256:manifest.sha256});if(result.sha256.toLowerCase()!==manifest.sha256)throw new Error('The downloaded APK checksum did not match the manifest.');setDownloaded(true);setDownloadProgress({downloadedBytes:result.sizeBytes,totalBytes:result.sizeBytes,percent:100});}
  catch(e){setError(errorMessage(e));setDownloaded(false);}finally{try{await listener?.remove();}catch(e){setError(x=>x?x+'; '+errorMessage(e):errorMessage(e));}setDownloading(false);}
 },[manifest]);
 const installUpdate=useCallback(async()=>{if(!isAndroid||!manifest||!downloaded)return;setError(null);try{const permission=await NativeUpdater.isInstallAllowed();if(!permission.allowed){setInstallPermissionRequired(true);return;}const result=await NativeUpdater.installVerifiedApk({sha256:manifest.sha256});setInstallPermissionRequired(result.permissionRequired);}catch(e){setError(errorMessage(e));}},[downloaded,manifest]);
 const openInstallSettings=useCallback(async()=>{if(!isAndroid)return;try{await NativeUpdater.openInstallSettings();}catch(e){setError(errorMessage(e));}},[]);
 useEffect(()=>{if(!isAndroid)return;let active=true;const initialize=async()=>{try{const version=await NativeUpdater.getAppVersion();if(active)setCurrentVersion(version);if(!repositoryConfigured)return;if(Date.now()-readLastCheck()>=AUTO_CHECK_INTERVAL_MS)await checkForUpdates();}catch(e){if(active)setError(errorMessage(e));}};void initialize();return()=>{active=false;};},[checkForUpdates]);
 const value=useMemo<UpdateContextValue>(()=>({isAndroid,repositoryConfigured,currentVersion,manifest,hasChecked,checking,lastChecked,error,downloading,downloadProgress,downloaded,installPermissionRequired,checkForUpdates,downloadUpdate,installUpdate,openInstallSettings}),[currentVersion,manifest,hasChecked,checking,lastChecked,error,downloading,downloadProgress,downloaded,installPermissionRequired,checkForUpdates,downloadUpdate,installUpdate,openInstallSettings]);
 return <UpdateContext.Provider value={value}>{children}</UpdateContext.Provider>;
}
export function useUpdates():UpdateContextValue{const value=useContext(UpdateContext);if(!value)throw new Error('useUpdates must be used within UpdateProvider.');return value;}
