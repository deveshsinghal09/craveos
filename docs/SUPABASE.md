# Supabase Auth

1. Run `pnpm db:migrate` against the CraveOS PostgreSQL database. Authentication uses hosted Supabase Auth alongside this application database.
2. In the ignored root `.env`, set `SUPABASE_URL` to the hosted project URL and `SUPABASE_PUBLISHABLE_KEY` to its sb_publishable_ key. Never use a service role or secret key. Set WEB_ORIGIN to the exact frontend origin without a trailing slash.
3. For [Google](https://supabase.com/docs/guides/auth/social-login/auth-google), configure a web OAuth client in Google Cloud. Use the callback URL shown in Supabase's Google provider settings as its authorized redirect URI. Enter the client ID and secret in Supabase. Add `http://localhost:3000/login` to Supabase's Auth redirect allowlist for local use. Add the exact HTTPS login URL for a hosted site. Set SUPABASE_GOOGLE=auto to follow the hosted Google setting. Google apps in testing may require adding test users.
4. For [email codes](https://supabase.com/docs/guides/auth/auth-email-passwordless), enable email, configure SMTP for external recipients and allow the /login redirect in the project settings. The default Magic Link template works with the same browser within ten minutes. For numeric codes, put {{ .Token }} in the Magic Link email template. Set SUPABASE_EMAIL=true. Use numeric codes of 6 to 10 digits.
5. After editing the environment, restart the API and open /login. Check each enabled method with a real recipient, invalid and expired codes, cancelled Google consent, repeat login, reload and logout. Verify a new user must choose city and diet, and that returning users recover the correct profile.

With auto enabled, reloading the account form checks Supabase Auth settings at most once every 30 seconds per API process. A failed check hides automatic methods. Explicit true and false flags remain available. Provider flags indicate configuration only. Test actual consent and email delivery separately.

The API sends codes and exchanges proofs with Supabase Auth over HTTPS. Google and email links use PKCE with a ten-minute HTTP-only verifier cookie. Provider tokens are discarded after verification. The project URL and Supabase user UUID identify the account. No client-supplied user ID is trusted. The single-use onboarding ticket expires after ten minutes. CraveOS issues its own 12-hour session. Signing out revokes that local session. A provider-side revocation does not invalidate an already issued local session immediately.

Password accounts remain separate even when their email matches a provider login. No automatic profile or cart migration occurs. Automated provider tests use stubbed HTTP responses and PostgreSQL. Live email delivery and OAuth consent require separate validation.

## Password registration and recovery

Apply migration 013 before starting this version of the API. Password registration now requires Supabase email. Existing passwords continue to work. No existing profile is automatically linked to a provider identity.

- Create account requests an email proof. A 202 response leaves the visitor signed out and creates no password account. Entering a code continues the form in memory. Opening a link in a new tab of the same browser requires entering the profile and password again. The verified email is fixed for that step.
- Forgot password uses the same email delivery channel. After verification, a password holder has ten minutes to set a new password. This revokes browser sessions and personal MCP tokens for that password account. Sign in again with the new password.
- For the local preview on port 3100, allow http://localhost:3100/login in Supabase redirects. Keep the production login URL on the allowlist. Check both confirmation and magic-link email templates for the desired code or link. Avoid sending repeated requests while a delivery is pending.
- The database stores only digests of the one-use signup and reset tickets. The application validates the verified provider email and binds registration to that email. Do not record credentials or verification links in logs.
