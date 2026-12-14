# Preferred Name correction

Display priority: a non-empty preferred_name (or supported alias), first + last name, then the existing API name. The same preferred name is used in Arabic and English UI. Legal first/middle/last name fields and full_name_ar remain unchanged; the original full_name is retained as legal_full_name when a legacy display alias is replaced. Applicant PDF legal-name fields remain separate from display names.

Shared API name lookup: summary/list responses with blank, null or missing preferred names are checked against authorized employee resources. The directory uses /list, paginated /employees when necessary, and /personal-data/{id}, then /employees/{id} if needed. It is scoped by API base, token and language, expires after 60 seconds, and is cleared after employee/applicant mutations. Employee mutation hooks invalidate React Query data. If all endpoints omit a preferred name or deny access, the UI uses the best available name; the frontend cannot recover a value never sent by the backend.

## Tests
Run from the project root (Node 22):

```
node scripts/test-employee-display-names.mjs
node scripts/test-employee-name-lookup.mjs
node scripts/test-applicant-export-regression.mjs
```

All passed in the editing environment. The API lookup and PDF renderer are mocked; the production API and browser were not tested. Production build requires installed dependencies.

## Deploy (Hostinger/Apache/LiteSpeed)

1. Check VITE_API_URL in .env points to the desired backend. Do not change the production API URL unless needed.
2. Run `npm ci` then `npm run build` locally or in CI.
3. Deploy the new dist contents as a single release. Upload the new hashed assets before replacing index.html. Do not manually mix JS files from different builds. If possible retain old hashed assets briefly for already-open browser tabs.
4. Vite copies public/.htaccess to dist/.htaccess. Merge the supplied cache/rewrite rules into your existing server configuration if it has custom redirects, security rules or a separate backend. Do not overwrite unrelated server configuration. Ensure the hidden file is uploaded. On other web servers configure equivalent HTML revalidation and hashed asset caching.
5. Purge hosting/CDN HTML cache if enabled. Hard refresh once (Ctrl+Shift+R).
6. Verify an employee with a saved non-empty preferred_name on the employee list, salary table and an employee dropdown in both UI languages. If still missing, inspect the three API responses for that employee, with tokens and personal details redacted.
