import { createClient } from 'npm:@supabase/supabase-js@2.95.3';
import { createDrawingHandler } from './handler.mjs';

const projectUrl = Deno.env.get('SUPABASE_URL')!;
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const db = createClient(projectUrl, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

Deno.serve(createDrawingHandler(db));
