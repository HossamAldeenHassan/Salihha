# Security checklist — 5 vibe-coding holes
1. API keys: never in frontend/repo. Server secrets only in GitHub Actions secrets / server env. Publishable/anon keys only with RLS.
2. Supabase: RLS deny-by-default every table, policy auth.uid()=owner_id, service_role server-only never VITE_/frontend.
3. Validation: frontend is UX only; server/DB constraints + Edge Functions re-validate totals, roles, quoteState, amounts.
4. Rate limiting: public endpoints (tracking, approval, parent report, login/PIN) need throttle + captcha online; local PIN throttle offline.
5. .env: never commit; .gitignore covers .env*, keystores; if leaked rotate immediately, history rewrite alone is not enough.
Backup import: deep-validate types/ranges, reject __proto__, strip credentials from exports.
