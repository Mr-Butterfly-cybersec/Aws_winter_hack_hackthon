# Ashwini Kumar Shivir (ASH) — Complete AWS & Frontend Explainer Guide

This document is the complete, triple-checked handoff guide for deploying the **Ashwini Kumar Shivir (ASH)** serverless AWS backend (`template.yaml` + `backend/`) and connecting it to the React frontend via **AWS Amplify**.

---

## 1. Triple-Check Readiness Audit

Every item below was audited and fixed across both frontend and backend before handoff:

| Area | Check | Status |
| --- | --- | --- |
| **SAM Template** | Valid `AWS::Serverless-2016-10-31`, no tabs, unique S3 bucket name using `${AWS::AccountId}`, PITR enabled on DynamoDB | Verified |
| **Cognito Auth** | Email sign-up/in, `custom:householdId` & `custom:householdName` schema attributes, JWT Authorizer on HTTP API v2 | Verified |
| **DynamoDB Single-Table** | `PK = HOUSEHOLD#<householdId>` isolation on every query/write, `MemberIndex` GSI, internal keys stripped in responses | Verified |
| **S3 Uploads Security** | Private encrypted bucket (`AES256`), blocked public access, MIME allowlist (`PDF/JPEG/PNG/WebP`), path traversal stripped, `GET /uploads/view` verifies `householdId/` prefix | Fixed & Verified |
| **Amazon SNS (SMS & SOS)** | Dedicated `SNSPublishMessagePolicy` on topic + `DirectSmsPublish` IAM statement for `+91` phone numbers, every dispatch logged to DynamoDB `ALERTLOG#` | Verified |
| **Amazon Lex V2 (EN / HI)** | Uses `LEX_BOT_ID` / `LEX_BOT_ALIAS_ID`, supports `en_IN` & `hi_IN`, gracefully falls back to saving the note in DynamoDB if a Lex locale isn't built yet | Fixed & Verified |
| **Alexa Webhook** | `/alexa/webhook` sets `Authorizer: NONE` for direct Alexa Skills Kit calls; handles `LaunchRequest`, `CheckMedicinesIntent`, `EmergencyHelpIntent` | Verified |
| **Abuse Protection** | HTTP API default throttle `5 req/s` (burst `10`); cost-sensitive routes (`/alerts/send`, `/alerts/sos`, `/voice/interpret`) capped at `1 req/s` (burst `2`); explicit unauthenticated `OPTIONS /{proxy+}` preflight route; Cognito email verification on self sign-up | Fixed & Verified |
| **Frontend Cognito Auth** | Raw Cognito `USER_PASSWORD_AUTH` sign-in, token storage + refresh, Bearer token injection, household scoping (`src/services/auth.ts`) | Fixed & Verified |
| **Frontend Sync** | ALL 10 collections (`members`, `medicines`, `records`, `doctors`, `allergies`, `conditions`, `cycles`, `alerts`, `alertLogs`, `notes`) + `householdName` persist in `localStorage` (demo mode) AND auto-hydrate/sync via `ashApi` when `VITE_USE_AWS_BACKEND=true` | Fixed & Verified |
| **Live Analytics** | Adding, toggling, or deleting medicines immediately updates `Medication adherence` (`Today` bar). Adding or deleting records immediately updates `Records by member`. Server `GET /analytics` matches the same logic | Verified |
| **Git Hygiene** | `.gitignore` excludes `.aws-sam/`, `samconfig.toml`, `backend/node_modules/`, `.env`, `.agents/` | Fixed & Verified |

---

## 2. Architecture Overview

```
React + Vite Frontend (AWS Amplify Hosting via amplify.yml)
        │
        ├── VITE_USE_AWS_BACKEND=false  ──▶ Local Demo Mode (localStorage)
        └── VITE_USE_AWS_BACKEND=true   ──▶ AWS API Gateway (HTTP API v2)
                                                  │
                 ┌────────────────────────────────┴───────────────────────────────┐
                 │  Cognito JWT Authorizer (except /alexa/webhook)                │
                 ▼                                                                ▼
        ┌───────────────────┐  ┌───────────────────┐  ┌──────────────────┐  ┌─────────────────┐
        │ household.mjs     │  │ crud.mjs          │  │ analytics.mjs    │  │ uploads.mjs     │
        │ GET/PUT/household │  │ /{entity}[/{id}]  │  │ GET /analytics   │  │ presign + view  │
        └─────────┬─────────┘  └─────────┬─────────┘  └────────┬─────────┘  └────────┬────────┘
                  └──────────────────────┴─────────────────────┘                     │
                                         ▼                                           ▼
                              DynamoDB Single-Table                        Private S3 Bucket
                              (ash-health-<stage>)                  (PDFs, scans, member photos)

        ┌───────────────────┐  ┌───────────────────┐  ┌──────────────────┐
        │ alerts.mjs        │  │ lex.mjs           │  │ alexa.mjs        │
        │ SNS SMS + SOS     │  │ Amazon Lex V2     │  │ Alexa Skills Kit │
        └───────────────────┘  └───────────────────┘  └──────────────────┘
```

---

## 3. Exact API Endpoints

| Method | Path | Handler | Auth | Purpose |
| --- | --- | --- | --- | --- |
| `GET` | `/household` | `household.mjs` | Cognito JWT | Get household name & metadata |
| `PUT` | `/household` | `household.mjs` | Cognito JWT | Set/rename household name |
| `GET` | `/{entity}` | `crud.mjs` | Cognito JWT | List items (supports `?memberId=mem-xxx`) |
| `POST` | `/{entity}` | `crud.mjs` | Cognito JWT | Create item |
| `GET` | `/{entity}/{id}` | `crud.mjs` | Cognito JWT | Get single item |
| `PUT` | `/{entity}/{id}` | `crud.mjs` | Cognito JWT | Update item (e.g., `takenToday`, `photoUrl`) |
| `DELETE` | `/{entity}/{id}` | `crud.mjs` | Cognito JWT | Delete item (updates analytics on next read) |
| `GET` | `/analytics` | `analytics.mjs` | Cognito JWT | Live computed dashboard metrics & counts |
| `POST` | `/uploads/presign` | `uploads.mjs` | Cognito JWT | Get presigned S3 `PUT` URL (`records` / `photos`) |
| `GET` | `/uploads/view?key=` | `uploads.mjs` | Cognito JWT | Refresh signed S3 `GET` URL (household-scoped) |
| `GET` | `/alerts/logs` | `alerts.mjs` | Cognito JWT | Latest 40 alert delivery logs |
| `POST` | `/alerts/send` | `alerts.mjs` | Cognito JWT | Send single SMS/topic reminder via SNS |
| `POST` | `/alerts/sos` | `alerts.mjs` | Cognito JWT | Broadcast Emergency SOS alert via SNS |
| `POST` | `/voice/interpret` | `lex.mjs` | Cognito JWT | Interpret EN/HI text via Amazon Lex V2 + save note |
| `POST` | `/alexa/webhook` | `alexa.mjs` | None (Alexa) | Alexa Skills Kit custom endpoint |

Supported `{entity}` collections:
`members`, `medicines`, `records`, `doctors`, `allergies`, `conditions`, `cycles`, `vitals`, `alerts`, `notes`.

---

## 4. Deploy Step-by-Step (AWS SAM + AWS CLI + Amplify)

### Prerequisites
- AWS CLI v2 (`aws --version`)
- AWS SAM CLI (`sam --version`) — [Install guide](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html)
- Node.js 20+ (`node --version`)
- Configured AWS credentials:
  ```bash
  aws configure
  # Region: ap-south-1 (Mumbai)
  ```

### Step 1: Install backend SDK dependencies
```bash
cd backend
npm install
```

### Step 2: Validate, build, and deploy with SAM
```bash
sam validate
sam build
sam deploy --guided
```
Recommended `--guided` inputs:
- **Stack Name:** `ash-backend-dev`
- **AWS Region:** `ap-south-1`
- **StageName:** `dev`
- **AllowedOrigin:** `*` *(tighten to your Amplify URL once deployed)*
- **LexBotId / LexBotAliasId:** leave blank initially
- **Confirm changes / IAM role creation:** `Y`

### Step 3: Read Stack Outputs
```bash
aws cloudformation describe-stacks \
  --stack-name ash-backend-dev \
  --query "Stacks[0].Outputs" \
  --output table
```

### Step 4: Connect Local Frontend
```bash
cd ../frontend
cp .env.example .env
```
Fill `.env` with the SAM Outputs:
```env
VITE_USE_AWS_BACKEND=true
VITE_AWS_REGION=ap-south-1
VITE_API_BASE_URL=https://YOUR_API_ID.execute-api.ap-south-1.amazonaws.com/dev
VITE_COGNITO_USER_POOL_ID=ap-south-1_XXXXXXXXX
VITE_COGNITO_CLIENT_ID=XXXXXXXXXXXXXXXXXXXXXXXXXX
```
Run `npm run dev` — the app automatically hydrates and syncs with DynamoDB, S3, SNS, and Lex V2!

### Step 5: Deploy Frontend to AWS Amplify
1. Open **AWS Console → AWS Amplify → Create new app → Host web app**.
2. Connect GitHub repository `Aws_winter_hack_hackthon`, branch `main`.
3. Select **My app is a monorepo** and set **App root** to `frontend` (Amplify reads the root `amplify.yml`, which runs `npm ci` → `npm run build` → `dist/`).
4. Add the exact `VITE_*` env vars from `.env` in **Amplify → Environment variables**.
5. After deploy, lock down CORS in SAM:
   ```bash
   sam deploy --parameter-overrides AllowedOrigin=https://main.YOUR_APP.amplifyapp.net
   ```

---

## 5. Service-by-Service Activation Notes

### Amazon Cognito Login Wiring
The frontend signs in and registers directly against Cognito via `frontend/src/services/auth.ts` (no extra npm packages).

1. Open **AWS Console → Amazon Cognito → User pools → `ash-users-dev`**. Self sign-up is enabled (`AdminCreateUserConfig.AllowAdminCreateUserOnly: false`) with email verification.
2. In the login screen, click **Create an account**, enter email + password (8+ chars, uppercase, lowercase, number), then enter the email verification code.
3. The app receives ID/access/refresh tokens, attaches `Authorization: Bearer <idToken>`, sets `X-Household-Id` from `custom:householdId` (or `sub`), and auto-refreshes expired tokens.
4. Optional fallback for demos: create a user manually in **Users → Create user**, set a permanent password, and mark the email verified.
5. The household name is editable in the sidebar (**Rename household** → `PUT /household`).

### Amazon Lex V2 (Voice Input — English & Hindi)
1. Open **AWS Console → Amazon Lex → Create bot**.
2. Add locales `en_IN` and `hi_IN`.
3. Add intents: `LogMedicineTaken`, `LogHealthNote`, `CheckDueMedicines`.
4. Build both locales and create an Alias (e.g., `live`).
5. Update the stack:
   ```bash
   sam deploy --parameter-overrides LexBotId=YOUR_BOT_ID LexBotAliasId=YOUR_ALIAS_ID
   ```

### Amazon SNS (SMS Delivery)
- In `ap-south-1`, open **Amazon SNS → Text messaging (SMS)**.
- New accounts start in **SMS Sandbox** — verify your `+91` test numbers first (or request production access).

### Amazon Alexa Skill
- In **Alexa Developer Console**, set your Custom Skill Endpoint (HTTPS) to the `AlexaWebhookUrl` output from SAM.
- Before public launch, add Alexa request signature verification (`ask-sdk-core` / `ask-sdk-express-adapter`) inside `backend/src/handlers/alexa.mjs`.

### S3 Member Photos & Lab PDFs
- Uploading a lab report in **Lab & Records** automatically calls `POST /uploads/presign` -> `PUT` directly to S3 -> saves `s3Key` in DynamoDB.
- To reopen an older document whose 1-hour URL expired, call `ashApi.getViewUrl(record.s3Key)` (`GET /uploads/view?key=...`).

---

## 6. How to Add More Features Later

Adding a new entity collection (e.g., `insurance` or `vaccinations`) takes 2 lines:
1. Add it to `ENTITY_PREFIX` in `backend/src/handlers/crud.mjs`.
2. Add its name to `EntityName` in `src/services/api.ts`.
3. Call `ashApi.list` / `ashApi.create` / `ashApi.update` / `ashApi.remove` — no new API routes or Lambdas required!

---

## 7. Pre-Production Security Checklist

- Restrict `AllowedOrigin` from `*` to your exact Amplify domain.
- Verify Alexa request signatures on `/alexa/webhook`.
- Enable Cognito MFA or email verification policies if deploying to real families.
- Keep `VITE_USE_AWS_BACKEND` cleanly separated between local demo (`false`) and Amplify (`true`).
- Never commit `.env`, `samconfig.toml`, or `.aws-sam/` (already ignored in `.gitignore`).

---

## 8. Tear Down Stack (When Needed)

Empty the S3 bucket first, then run:
```bash
aws cloudformation delete-stack --stack-name ash-backend-dev
```
