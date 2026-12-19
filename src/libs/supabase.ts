import { createClient } from "@supabase/supabase-js";
import { Database } from "../database.types";

export const supabaseClient = (jwt: string) =>
  createClient<Database>(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    {
      global: { headers: { Authorization: `Bearer ${jwt}` } },
    },
  );

// Bypasses RLS. Only for sign-in: the user row (and its id, the JWT's sub) doesn't exist yet.
// Everything else goes through supabaseClient(req.token!).
export const supabaseAdminClient = () =>
  createClient<Database>(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
  );
