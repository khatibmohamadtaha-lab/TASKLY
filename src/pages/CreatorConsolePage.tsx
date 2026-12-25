import { useEffect, useRef, useState } from 'react';
import { ShieldCheck, UploadCloud, LockKeyhole, PackageCheck, LogOut, UserRound, Copy, LoaderCircle } from 'lucide-react';
import { useStore } from '../lib/store';
import { PageHeader, SectionHeader } from '../components/ui';
import { supabase } from '../lib/supabase';
import type { Session } from '@supabase/supabase-js';

export function CreatorConsolePage() {
  const { t, lang, pushToast } = useStore();
  const inputRef = useRef<HTMLInputElement>(null);
  const [session,setSession]=useState<Session|null>(null);
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [selectedFile,setSelectedFile]=useState<File|null>(null);
  const [versionCode,setVersionCode]=useState('');
  const [versionName,setVersionName]=useState('');
  const [releaseNotes,setReleaseNotes]=useState('');
  const [owner,setOwner]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [authMode,setAuthMode]=useState<'login'|'register'>('login');

  useEffect(()=>{
    let active=true;
    void supabase.auth.getSession().then(({data})=>{if(active)setSession(data.session);});
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,next)=>{setSession(next);});
    return()=>{active=false;subscription.unsubscribe();};
  },[]);

  useEffect(()=>{
    let active=true;
    if(!session?.user.id){setOwner(false);return;}
    void supabase.from('creator_roles').select('role').eq('user_id',session.user.id).maybeSingle()
      .then(({data,error})=>{if(!active)return;setOwner(!error&&data?.role==='owner');});
    return()=>{active=false;};
  },[session?.user.id]);

  async function authenticate(){
    setBusy(true);setMessage('');
    try{
      const result=authMode==='login'
        ? await supabase.auth.signInWithPassword({email:email.trim(),password})
        : await supabase.auth.signUp({email:email.trim(),password});
      if(result.error)throw result.error;
      if(authMode==='register'&&!result.data.session)setMessage(lang==='fa'?'حساب ساخته شد؛ ایمیل خود را برای تأیید بررسی کنید.':'Account created. Check your email to confirm it, then sign in.');
      else setMessage(lang==='fa'?'ورود انجام شد.':'Signed in.');
      setPassword('');
    }catch(error){setMessage(error instanceof Error?error.message:t('creatorAuthError'));}
    finally{setBusy(false);}
  }

  async function publish(){
    if(!session||!owner||!selectedFile)return;
    const code=Number(versionCode),name=versionName.trim();
    if(!Number.isSafeInteger(code)||code<1||!name||!/^\d+\.\d+\.\d+(?:[-+][A-Za-z0-9.-]+)?$/.test(name)){
      setMessage(lang==='fa'?'کد نسخه یا نام نسخه معتبر نیست.':'Enter a valid version code and semantic version name.');return;
    }
    if(selectedFile.size<4||selectedFile.size>100*1024*1024){setMessage(t('creatorUploadHint'));return;}
    setBusy(true);setMessage('');
    try{
      const {data:upload,error:uploadError}=await supabase.functions.invoke('create-release-upload',{
        body:{versionCode:code,versionName:name,fileName:selectedFile.name}
      });
      if(uploadError)throw uploadError;
      if(!upload?.path||!upload?.token)throw new Error('Upload URL was not returned.');
      const {error:storageError}=await supabase.storage.from('taskly-releases').uploadToSignedUrl(upload.path,upload.token,selectedFile,{contentType:'application/vnd.android.package-archive',upsert:false});
      if(storageError)throw storageError;
      const {data:published,error:finalizeError}=await supabase.functions.invoke('finalize-release',{
        body:{path:upload.path,versionCode:code,versionName:name,releaseNotes}
      });
      if(finalizeError)throw finalizeError;
      if(!published?.published)throw new Error('Server did not confirm publication.');
      setMessage(t('creatorPublished'));pushToast(t('creatorPublished'),'success');setSelectedFile(null);if(inputRef.current)inputRef.current.value='';
    }catch(error){setMessage(error instanceof Error?error.message:t('creatorPublishFailed'));}
    finally{setBusy(false);}
  }

  return <div>
    <PageHeader title={t('creatorConsole')} />
    <section className="glass mb-6 rounded-3xl border border-emerald-500/20 p-6">
      <div className="mb-3 flex items-center gap-3">
        <div className="rounded-2xl bg-emerald-500/10 p-3 text-emerald-500"><ShieldCheck size={22}/></div>
        <div><h2 className="font-bold">{t('creatorEdition')}</h2><p className="text-xs text-slate-500">{t('creatorEditionDesc')}</p></div>
      </div>
      <p className="text-sm leading-7 text-slate-600 dark:text-slate-300">{t('creatorSecurityNotice')}</p>
    </section>

    {!session ? <section className="glass mb-6 rounded-3xl p-6">
      <SectionHeader title={authMode==='login'?t('creatorLogin'):t('creatorRegister')}/>
      <div className="space-y-3">
        <label className="block text-sm"><span className="mb-1 block">{t('creatorEmail')}</span><input className="input-glass w-full px-3 py-2.5" type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} /></label>
        <label className="block text-sm"><span className="mb-1 block">{t('creatorPassword')}</span><input className="input-glass w-full px-3 py-2.5" type="password" autoComplete={authMode==='login'?'current-password':'new-password'} value={password} onChange={e=>setPassword(e.target.value)} /></label>
        <button disabled={busy||!email.trim()||password.length<8} onClick={()=>void authenticate()} className="w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">{busy?t('loading'):authMode==='login'?t('creatorLogin'):t('creatorRegister')}</button>
        <button disabled={busy} onClick={()=>setAuthMode(authMode==='login'?'register':'login')} className="w-full rounded-xl border border-slate-400/30 px-4 py-2.5 text-sm">{authMode==='login'?t('creatorRegister'):t('creatorLogin')}</button>
      </div>
      {message&&<p role="status" className="mt-3 break-words text-sm text-amber-600">{message}</p>}
    </section> : <>
      <section className="glass mb-6 rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-semibold">{t('creatorSession')}</h2><button onClick={()=>void supabase.auth.signOut()} className="flex items-center gap-2 rounded-lg border border-slate-400/30 px-3 py-2 text-xs"><LogOut size={14}/>{t('creatorLogout')}</button></div>
        <p className="mt-2 break-all text-sm">{session.user.email}</p>
        <div className="mt-3 flex items-center gap-2 text-xs text-slate-500"><UserRound size={14}/>{t('creatorUserId')}</div>
        <div className="mt-1 flex items-center gap-2"><code className="break-all text-xs">{session.user.id}</code><button aria-label="Copy account ID" onClick={()=>{void navigator.clipboard.writeText(session.user.id);}}><Copy size={14}/></button></div>
        <p className={owner?'mt-4 text-sm text-emerald-600':'mt-4 text-sm text-amber-600'}>{owner?t('creatorRoleReady'):t('creatorRolePending')}</p>
      </section>
      {owner&&<section className="glass mb-6 rounded-3xl p-6">
        <SectionHeader title={t('publishUpdate')}/>
        <p className="mb-4 text-xs text-slate-500">{t('creatorUploadHint')}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm"><span className="mb-1 block">{t('creatorVersionCode')}</span><input className="input-glass w-full px-3 py-2.5" type="number" min="1" step="1" value={versionCode} onChange={e=>setVersionCode(e.target.value)}/></label>
          <label className="block text-sm"><span className="mb-1 block">{t('creatorVersionName')}</span><input className="input-glass w-full px-3 py-2.5" placeholder="1.2.0" value={versionName} onChange={e=>setVersionName(e.target.value)}/></label>
        </div>
        <label className="mt-3 block text-sm"><span className="mb-1 block">{t('creatorReleaseNotes')}</span><textarea className="input-glass min-h-24 w-full px-3 py-2.5" maxLength={10000} value={releaseNotes} onChange={e=>setReleaseNotes(e.target.value)}/></label>
        <div className="mt-4 rounded-2xl border border-dashed border-slate-400/40 p-5 text-center">
          <UploadCloud className="mx-auto mb-3 text-blue-500" size={30}/>
          <p className="mb-2 text-sm font-semibold">{t('selectApk')}</p>
          <input ref={inputRef} type="file" accept=".apk,application/vnd.android.package-archive" className="hidden" onChange={e=>setSelectedFile(e.target.files?.[0]??null)}/>
          <button type="button" onClick={()=>inputRef.current?.click()} className="rounded-xl bg-blue-500 px-4 py-2 text-xs font-semibold text-white">{t('chooseFile')}</button>
          {selectedFile&&<p className="mt-3 break-all text-xs text-slate-500">{selectedFile.name} · {(selectedFile.size/1024/1024).toFixed(1)} MB</p>}
        </div>
        <button type="button" disabled={busy||!selectedFile||!versionCode||!versionName.trim()} onClick={()=>void publish()} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">
          {busy?<LoaderCircle className="animate-spin" size={17}/>:<PackageCheck size={17}/>} {busy?t('creatorPublishing'):t('publishUpdate')}
        </button>
      </section>}
    </>}
    {message&&session&&<p role="status" className="mb-4 break-words text-sm text-slate-500">{message}</p>}
    <div className="flex items-start gap-3 rounded-2xl bg-amber-500/10 p-4 text-xs leading-6 text-amber-700 dark:text-amber-300"><LockKeyhole size={18} className="mt-1 shrink-0"/><p>{t('creatorConsoleLocalOnly')}</p></div>
  </div>;
}
