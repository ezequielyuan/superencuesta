import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

/** Cliente anónimo sin sesión: solo ve lo que RLS permite a cualquiera. */
export const publicClient = () =>
  createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
