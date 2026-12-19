<p align="center">
  <img src="./assets/logo-light.png" alt="Ashwini Kumar Shivir" width="112" />
</p>

<h1 align="center">Ashwini Kumar Shivir</h1>

<p align="center">
  Unified family health dashboard for medicines, lab reports, doctors, allergies, women’s cycle tracking, senior citizen priority care, emergency SOS, and pet health — built with React, Tailwind CSS, shadcn charts/sidebar, and a plug-and-play AWS serverless backend.
</p>

---

## Repository Structure

```
.
├── frontend/     # React 19 + Vite + Tailwind v4 + Recharts/shadcn UI
├── backend/      # AWS SAM template.yaml, Node.js 22 Lambda handlers & explainer.md
├── assets/       # Brand logos (light & dark), family demo portraits & UI.md
└── README.md     # You are here
```

---

## Key Features

- **Household & Member Profiles:** Add parents, siblings, spouse, children, seniors, and pets (with client-side photo upload & local Indian family demo portraits).
- **Medicines & Schedule:** Daily doses, refills, low-supply warnings, prescribing doctors, and per-medicine Amazon Alexa / SMS toggles.
- **Lab Reports & Medical Records:** Filterable documents (`Lab Report`, `Prescription`, `Imaging`, `Vaccination`, `Vet Record`), PDF/image upload (S3 presigned URLs), expandable biomarker tables, and delete actions.
- **Doctors, Allergies & Current Treatment:** Assigned physicians/vets, next appointments, severity-tagged allergies, and ongoing care plans.
- **Live Analytics (shadcn charts + Recharts):** Vitals trend, dynamic medication adherence (recomputes immediately when medicines are added, toggled, or deleted), biomarker trends, records by member, and pet weight tracking.
- **Women’s Health Mode:** Circular phase donut ring (`Period`, `Follicular`, `Fertile window`, `Luteal`), predicted dates, symptom/mood logs, and private SMS reminder status.
- **Senior Priority & Emergency Mode:** Larger touch controls, one-tap medicine check-ins, blood group & critical allergy summary card, copy/print actions, and Alexa + SMS SOS broadcast.
- **Accessibility & Voice (EN / हिंदी):** Light, Dark, and High Contrast (`AAA 21:1`) themes, 4 font pairings (`Editorial`, `Modern sans`, `Accessible / Atkinson Hyperlegible`, `Classic serif`), 3 text sizes (`Standard`, `Large`, `Senior XL`), and bilingual voice input (Web Speech API + Amazon Lex V2 backend).

---

## Quick Start

### 1. Run the Frontend (Demo Mode — no AWS needed)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` and click **Enter demo workspace**.

### 2. Deploy the AWS Backend (Plug-and-Play)

See the full triple-checked deployment guide in **[backend/explainer.md](./backend/explainer.md)**.

```bash
cd backend
npm install
sam validate
sam build
sam deploy --guided
```

Then copy `frontend/.env.example` to `frontend/.env`, paste the SAM outputs (`ApiEndpoint`, `UserPoolId`, `UserPoolClientId`), and set `VITE_USE_AWS_BACKEND=true`.

### AWS Services Used

- **Amazon Cognito** — Authentication & household isolation (`custom:householdId`)
- **Amazon DynamoDB** — Single-table household store (`PAY_PER_REQUEST`, PITR enabled)
- **Amazon S3** — Encrypted private bucket for PDFs, scans & member photos (presigned URLs)
- **Amazon SNS** — Transactional SMS reminders & Emergency SOS broadcasts
- **Amazon API Gateway (HTTP API v2)** & **AWS Lambda (Node.js 22)**
- **Amazon Bedrock Data Automation (BDA) & Bedrock Converse** — Lab report & prescription extraction (`POST /records/extract`, `GET /records/extract/{jobId}`) with `apac.amazon.nova-lite-v1:0` fallback
- **SMTP (Nodemailer)** — Direct HTML email alerts & family health summary reports (`POST /alerts/email`, `POST /reports/email`) with 24-hour S3 presigned attachment links
- **Amazon Lex V2** — Voice interpretation (`en_IN` & `hi_IN`)
- **Alexa Skills Kit** — `/alexa/webhook` voice skill endpoint
- **AWS Amplify Hosting** — Continuous frontend deployment (`amplify.yml` at repo root, `appRoot: frontend`)
