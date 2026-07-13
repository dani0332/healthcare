# Welluna Test Run Guide

This guide explains how to run the main verification checks for Welluna before delivery or deployment.

## Recommended Test Order

Run the checks in this order:

1. Backend TypeScript check
2. Backend automated tests
3. Frontend TypeScript check
4. Frontend Playwright end-to-end tests
5. Security baseline scan with OWASP ZAP

## Backend Checks

Open PowerShell and go to the backend folder:

```powershell
cd C:\wellunacare\WellunaCare\backend
```

Run the TypeScript compile check:

```powershell
npx tsc --noEmit
```

Run all backend tests:

```powershell
npm test
```

Run one specific backend test file:

```powershell
npx jest path\to\file.spec.ts --runInBand
```

Example:

```powershell
npx jest src\modules\profiles\profiles.access-control.integration-spec.ts --runInBand
```

## Frontend Checks

Go to the frontend folder:

```powershell
cd C:\wellunacare\WellunaCare\frontend
```

Run the TypeScript compile check:

```powershell
npx tsc --noEmit
```

Run Playwright end-to-end tests:

```powershell
npx playwright test
```

If Playwright browsers are missing, install them first:

```powershell
npx playwright install
```

Open the Playwright HTML report:

```powershell
npx playwright show-report
```

Playwright output is generated in:

```text
frontend/playwright-report/
frontend/test-results/
```

## Accessibility Checks

Accessibility checks that use Playwright and axe-core are run through the frontend Playwright suite:

```powershell
cd C:\wellunacare\WellunaCare\frontend
npx playwright test
```

Review the Playwright report after the run:

```powershell
npx playwright show-report
```

## Security Scan

Make sure Docker Desktop is running.

From the project root:

```powershell
cd C:\wellunacare\WellunaCare
```

Run the OWASP ZAP baseline scan against staging:

```powershell
docker run -t owasp/zap2docker-stable zap-baseline.py -t https://staging.getwelluna.com -c zap.yaml -r owasp-zap-baseline-report.html -J owasp-zap-baseline-report.json
```

The scan generates:

```text
owasp-zap-baseline-report.html
owasp-zap-baseline-report.json
```

## What Passing Means

The build is considered ready for delivery when:

- Backend TypeScript check passes.
- Backend tests pass.
- Frontend TypeScript check passes.
- Playwright tests pass.
- Accessibility checks do not report blocking issues.
- OWASP ZAP baseline scan has been reviewed and no high-risk unresolved issue remains.

## Common Troubleshooting

If TypeScript fails, fix compile errors before running functional tests.

If Playwright fails because browsers are missing, run:

```powershell
npx playwright install
```

If Playwright cannot reach the app, make sure the frontend app is running or the configured test server started correctly.

If the ZAP scan fails, confirm Docker Desktop is running and the staging URL is reachable:

```text
https://staging.getwelluna.com
```

If backend tests fail due to environment configuration, confirm the required backend environment variables are present in the local `.env` file. Do not commit secret values.
