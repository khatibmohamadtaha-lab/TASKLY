import { createClient } from '@supabase/supabase-js';

// Publishable keys are designed for public clients. All privileged operations
// remain behind Edge Functions and server-side creator-role checks.
export const TASKLY_SUPABASE_URL = 'https://tuwqjjvjdxatsdatcaid.supabase.co';
export const TASKLY_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_kU62_S_tuDoW7TyFLMbm6Q_zmD0EsRW';
export const TASKLY_RELEASE_MANIFEST_URL = `${TASKLY_SUPABASE_URL}/functions/v1/latest-release`;

export const supabase = createClient(TASKLY_SUPABASE_URL, TASKLY_SUPABASE_PUBLISHABLE_KEY, {
  auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
});
