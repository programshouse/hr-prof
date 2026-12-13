# Applicant export / shared-list recovery

## Changes
- Corrected the `useEmployeesHeaderQuery.js.js` source filename to match all three employee page imports.
- Shared branch, department, position, shift, salary-method and employee queries now extract actual list rows (including Laravel resource envelopes, nested paginators, named lists and numeric-key objects). No API endpoints or HTTP request contracts changed.
- Shared filters and employee selection no longer call array methods on an object. The accountant-sheet salary-method query now shares the normalized hook instead of writing a different response shape to the same React Query key.
- Applicant list/detail mapping handles wrapped responses; PDF dependencies load only when export is requested. The whole export is caught and errors are surfaced via a toast instead of propagating into the page.
- Route error handling retries a stale-module failure once per route per two minutes; ordinary rendering/data errors do not cause automatic reloads. Vercel cache headers revalidate HTML and retain content-hashed assets.
- Restored public assets, scripts and documentation that were present in the supplied repository history but absent from the uploaded working tree.

## Verify / deploy
1. Remove the old `src/features/employees/hooks/useEmployeesHeaderQuery.js.js` if applying files manually. Do not leave both versions.
2. With Node.js 22.16 or newer, run `npm ci`, then `node scripts/test-applicant-export-regression.mjs`, then `npm run build`.
3. Deploy the complete generated `dist/` as one release. Do not merge a partial build with files from a different release. On non-Vercel hosting ensure SPA routes and `index.html` have `Cache-Control: no-cache, must-revalidate`; hashed `/assets/` files may be cached immutably. Keep prior hashed assets briefly if using atomic releases. Preserve existing API/server routing.
4. Purge any stale CDN HTML cache and hard refresh the browser once (`Ctrl+Shift+R`). Do not delete the backend or any database records.
5. Smoke-test Applicants list/filter, applicant profile and Export Personal Info with complete/missing qualifications, Arabic names, and assigned managers; Employees active/inactive/total; Settings; Attendance and Salary/Accountant filters. Navigate between them without reloading.

## Verification performed in the repair environment
- Node regression script passed (real data mapper and PDF orchestration with mocked jsPDF, font loader and toast; not a real PDF rendering test).
- TypeScript parser checked 855 source files: zero syntax errors. Traversal of 769 source modules reachable from the application entry point found zero unresolved local import paths.
- Full Vite production build and real browser/API tests could not be performed: dependencies were absent and npm's offline cache did not contain the required packages. The archive is source, not a built deployment.
- The exact production response and deployed JavaScript bundle were not supplied; the export mismatch is consistent with mixed/cached builds, but its exact live-server cause cannot be confirmed here.
