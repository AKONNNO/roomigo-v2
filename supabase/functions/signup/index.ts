// Sign-up edge function — developed by Prince Korankye Akonno
// Creates a new Roomigo account and marks the email as already confirmed, so
// signing up no longer requires a confirmation email / link — the user is
// signed straight in. The caller is a brand-new (anonymous) user, so this
// endpoint intentionally does not require an existing session JWT.
import { serve } from "https://deno.land/std@0.190.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const body = await req.json().catch(() => ({}))
    const email = String(body.email || "").trim().toLowerCase()
    const password = String(body.password || "")
    const metadata = body.metadata || {}

    if (!email || !/^\S+@\S+\.\S+$/.test(email) || !password) {
      console.log("[signup] invalid email or missing password")
      return new Response(
        JSON.stringify({ error: "Please provide a valid email and password." }),
        { status: 400, headers: corsHeaders }
      )
    }

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )

    // email_confirm: true pre-confirms the address, so no confirmation email is
    // sent and the sign-in step below succeeds immediately.
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: metadata,
    })

    if (error) {
      console.log("[signup] createUser error", error.message)
      let message = error.message
      if (/already registered/i.test(message)) {
        message = "An account with this email already exists. Please sign in instead."
      } else if (/rate limit/i.test(message)) {
        message = "Too many account-creation attempts for this email recently. Please wait about an hour and try again, or sign in if your account was already created."
      }
      return new Response(JSON.stringify({ error: message }), { status: 400, headers: corsHeaders })
    }

    console.log("[signup] account created", { id: data.user.id, email: data.user.email })
    return new Response(
      JSON.stringify({ user: { id: data.user.id, email: data.user.email } }),
      { status: 200, headers: corsHeaders }
    )
  } catch (err) {
    console.error("[signup] unexpected error", err)
    return new Response(
      JSON.stringify({ error: "Something went wrong. Please try again." }),
      { status: 500, headers: corsHeaders }
    )
  }
})
