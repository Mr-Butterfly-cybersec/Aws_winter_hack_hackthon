<p align="center">
  <img src="./assets/logo-light.png" alt="Ashwini Kumar Shivir" width="112" />
</p>

<h1 align="center">Ashwini Kumar Shivir</h1>

<p align="center">
  Unified family health dashboard for medicines, lab reports, Winter Special weather & CPCB AQI care, Critical Care, doctors, allergies, women’s cycle tracking, senior citizen priority care, emergency SOS, and pet health — built with React, Tailwind CSS, shadcn charts/sidebar, and a plug-and-play AWS serverless backend in Mumbai (<code>ap-south-1</code>).
</p>

<p align="center">
  <a href="https://ashwini-kumar-shivir.amplify.app">
    <img src="https://img.shields.io/badge/Live_App-AWS_Amplify-FF9900?style=for-the-badge&logo=awsamplify&logoColor=white" alt="Live App on AWS Amplify" />
  </a>
  <a href="https://www.youtube.com/embed/YOUR_VIDEO_ID?autoplay=1">
    <img src="https://img.shields.io/badge/Watch_Demo-YouTube-FF0000?style=for-the-badge&logo=youtube&logoColor=white" alt="Watch Demo on YouTube" />
  </a>
  <a href="https://builder.aws.com/content/3NkFMCTLyo7EPd0FQ4OjTtiYuUr/building-ashwini-kumar-shivir-a-serverless-family-health-platform-on-aws-in-4-days">
    <img src="https://img.shields.io/badge/Read_Story-AWS_Builder_Center-232F3E?style=for-the-badge&logo=amazonaws&logoColor=FF9900" alt="AWS Builder Center Article" />
  </a>
</p>

---

## Video Walkthrough (Click to Auto-Play)

<p align="center">
  <a href="https://www.youtube.com/embed/wWAlfUm6Zbc?si=HykXEz86Mjcrbrz5?autoplay=1" target="_blank">
    <img src="https://img.youtube.com/vi/wWAlfUm6Zbc?si=HykXEz86Mjcrbrz5/maxresdefault.jpg" alt="Watch Ashwini Kumar Shivir 3-Minute Demo" width="100%" />
  </a>
</p>

---

## AWS Serverless Architecture (`backend/template.yaml`)

<p align="center">
  <img src="https://prod-assets.cosmic.aws.dev/a/3NkGqXuf9u4rS4ccWGtNm7uLCWy/Scre.webp" alt="Ashwini Kumar Shivir AWS SAM Architecture" width="100%" />
</p>

---

## Repository Structure

```text
.
├── frontend/             # React 19 + Vite + Tailwind v4 + Recharts/shadcn UI
├── backend/              # AWS SAM template.yaml, Node.js 22 Lambda handlers & explainer.md
├── ocr_fallback/         # Resilient Unlimited-OCR fallback workflow for dense multi-diagnosis PDFs
├── assets/               # Brand logos (light & dark), family demo portraits & UI.md
├── sample_lab_report.pdf # Sample diagnostic lab report for testing AI biomarker extraction
├── amplify.yml           # AWS Amplify Hosting build configuration
└── README.md             # You are here
```

---

## Key Features

- **Household & Member Profiles:** Add parents, siblings, spouse, children, seniors, and pets (with client-side photo upload & local Indian family demo portraits).
- **Medicines & Schedule:** Daily doses, refills, low-supply warnings, prescribing doctors, and per-medicine Amazon Alexa / SMS toggles.
- **Lab Reports & AI Biomarker Extraction:** Filterable documents (`Lab Report`, `Prescription`, `Imaging`, `Vaccination`, `Vet Record`), PDF/image upload (S3 presigned URLs), multi-stage **Amazon BDA + Bedrock Nova + AWS Textract + OCR** biomarker extraction, expandable tables, and longitudinal trend graphs.
- **Winter Special & Critical Care:** Seasonal elder-care guidance paired with live local weather & **CPCB Air Quality Index (AQI)** respiratory monitoring, plus dedicated Critical Care workflows.
- **Doctors, Allergies & Current Treatment:** Assigned physicians/vets, next appointments, severity-tagged allergies, and ongoing care plans.
- **Live Analytics (shadcn charts + Recharts):** Vitals trend, dynamic medication adherence (recomputes immediately when medicines are added, toggled, or deleted), biomarker trends, records by member, and pet weight tracking.
- **Women’s Health Mode:** Circular phase donut ring (`Period`, `Follicular`, `Fertile window`, `Luteal`), predicted dates, symptom/mood logs, and private SMS reminder status.
- **Senior Priority & Emergency Mode:** Larger touch controls, one-tap medicine check-ins, blood group & critical allergy summary card, copy/print actions, HTML doctor email reports, and Alexa + SMS SOS broadcast.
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
- **Amazon API Gateway (HTTP API v2)** & **AWS Lambda (Node.js 22)** — JWT auth, CORS & per-route rate limiting
- **Amazon Bedrock Data Automation (BDA), Bedrock Converse & AWS Textract** — Resilient multi-stage lab report & prescription extraction (`POST /records/extract`, `GET /records/extract/{jobId}`) with `apac.amazon.nova-lite-v1:0` and OCR fallback
- **SMTP (Nodemailer)** — Direct HTML email alerts & family health summary reports (`POST /alerts/email`, `POST /reports/email`) with 24-hour S3 presigned attachment links
- **Amazon Lex V2** — Voice interpretation (`en_IN` & `hi_IN`)
- **Alexa Skills Kit** — `/alexa/webhook` voice skill endpoint
- **AWS Amplify Hosting** — Production HTTPS frontend deployment (`https://ashwini-kumar-shivir.amplify.app`, `amplify.yml` at repo root)
