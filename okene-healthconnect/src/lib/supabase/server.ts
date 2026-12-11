import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabasePublicEnv } from "@/lib/supabase/env";

type ServerClientOptions = {
  /** When false, newly written auth cookies omit maxAge/expires so they expire when the browser closes. */
  persistentSession?: boolean;
};

export async function createSupabaseServerClient(options: ServerClientOptions = {}) {
  const env = getSupabasePublicEnv();
  if (!env) {
    return null;
  }

  const cookieStore = await cookies();
  const persistent = options.persistentSession ?? true;

  return createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options: cookieOptions } of cookiesToSet) {
            const isDeletion = value === "" || cookieOptions?.maxAge === 0;
            if (!persistent && !isDeletion) {
              const sessionScoped = { ...cookieOptions };
              delete sessionScoped.maxAge;
              delete sessionScoped.expires;
              cookieStore.set(name, value, sessionScoped);
            } else {
              cookieStore.set(name, value, cookieOptions);
            }
          }
        } catch {
          // Called from a Server Component render where cookies are read-only;
          // `src/proxy.ts` handles refreshing session cookies on requests.
        }
      },
    },
  });
}
