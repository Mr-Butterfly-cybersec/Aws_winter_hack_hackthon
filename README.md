<p align="center">
  <img src="./assets/logo-light.png" alt="Ashwini Kumar Shivir" width="112" />
</p>

<h1 align="center">Ashwini Kumar Shivir</h1>

<p align="center">
  Unified family health dashboard for medicines, AI lab reports, Winter Special weather & CPCB AQI care, Critical Care, doctors, allergies, women’s cycle tracking, senior citizen priority care, emergency SOS, and pet health — built with React, Tailwind CSS, shadcn charts/sidebar, and a 100% serverless AWS architecture in Mumbai (<code>ap-south-1</code>).
</p>

<p align="center">
  <a href="https://ashwini-kumar-shivir.amplify.app">
    <img src="https://img.shields.io/badge/Live_App-AWS_Amplify-FF9900?style=for-the-badge&logo=awsamplify&logoColor=white" alt="Live App on AWS Amplify" />
  </a>
  <a href="https://youtu.be/wWAlfUm6Zbc">
    <img src="https://img.shields.io/badge/Watch_Demo-YouTube-FF0000?style=for-the-badge&logo=youtube&logoColor=white" alt="Watch Demo on YouTube" />
  </a>
  <a href="https://builder.aws.com/content/3NkFMCTLyo7EPd0FQ4OjTtiYuUr/building-ashwini-kumar-shivir-a-serverless-family-health-platform-on-aws-in-4-days">
    <img src="https://img.shields.io/badge/Read_Story-AWS_Builder_Center-232F3E?style=for-the-badge&logo=amazonaws&logoColor=FF9900" alt="AWS Builder Center Article" />
  </a>
</p>

---

## Video Walkthrough (Click to Play)

<p align="center">
  <a href="https://youtu.be/wWAlfUm6Zbc" target="_blank">
    <img src="https://img.youtube.com/vi/wWAlfUm6Zbc/maxresdefault.jpg" alt="Watch Ashwini Kumar Shivir 3-Minute Demo on YouTube" width="100%" />
  </a>
</p>

---

## Serverless AWS Architecture

<p align="center">
  <img src="https://prod-assets.cosmic.aws.dev/a/3NkGqXuf9u4rS4ccWGtNm7uLCWy/Scre.webp" alt="Ashwini Kumar Shivir AWS SAM Architecture" width="100%" />
</p>

---

## Project Modules

```text
.
├── frontend/             # React 19 + Vite + Tailwind v4 + Recharts/shadcn UI
├── backend/              # AWS SAM serverless architecture & Node.js 22 ESM Lambda handlers
├── ocr_fallback/         # Resilient OCR fallback workflow for dense multi-diagnosis PDFs
├── assets/               # Brand logos (light & dark), family demo portraits & UI docs
├── sample_lab_report.pdf # Sample diagnostic lab report for testing AI biomarker extraction
└── README.md             # Project overview
```

---

## Key Features

- **Household & Member Profiles:** Add parents, siblings, spouse, children, seniors, and pets (with client-side photo upload & local Indian family demo portraits).
- **Medicines & Schedule:** Daily doses, refills, low-supply warnings, prescribing doctors, and per-medicine Amazon Alexa / SMS toggles.
- **Lab Reports & AI Biomarker Extraction:** Filterable documents (`Lab Report`, `Prescription`, `Imaging`, `Vaccination`, `Vet Record`), private PDF/image upload (S3 presigned URLs), multi-stage **Amazon BDA + Bedrock Nova + AWS Textract + OCR** extraction, expandable biomarker tables, and trend graphs.
- **Winter Special & Critical Care:** Seasonal elder-care guidance paired with live local weather & **CPCB Air Quality Index (AQI)** respiratory monitoring, plus dedicated Critical Care workflows.
- **Doctors, Allergies & Current Treatment:** Assigned physicians/vets, next appointments, severity-tagged allergies, and ongoing care plans.
- **Live Analytics (shadcn charts + Recharts):** Vitals trend, dynamic medication adherence, biomarker trends, records by member, and pet weight tracking.
- **Women’s Health Mode:** Circular phase donut ring (`Period`, `Follicular`, `Fertile window`, `Luteal`), predicted dates, symptom/mood logs, and private reminder status.
- **Senior Priority & Emergency Mode:** Larger touch controls, one-tap medicine check-ins, blood group & critical allergy summary card, HTML doctor email reports, and Alexa + SMS SOS broadcast.
- **Accessibility & Voice (EN / हिंदी):** Light, Dark, and High Contrast (`AAA 21:1`) themes, 4 font pairings, 3 text sizes (`Standard`, `Large`, `Senior XL`), and bilingual voice input (Web Speech API + Amazon Lex V2).

---

## AWS Services Used (`ap-south-1`)

- **AWS Amplify Hosting** — Global HTTPS frontend hosting (`https://ashwini-kumar-shivir.amplify.app`)
- **Amazon Cognito** — User authentication & strict household data isolation (`custom:householdId`)
- **Amazon API Gateway (HTTP API v2) & AWS Lambda (Node.js 22)** — JWT route protection, CORS & per-route rate limiting
- **Amazon DynamoDB** — Single-table on-demand household health store (`PAY_PER_REQUEST`, PITR enabled)
- **Amazon S3** — Encrypted private bucket for medical PDFs, scans & member photos via short-lived presigned URLs
- **Amazon Bedrock Data Automation (BDA), Bedrock Converse & AWS Textract** — Resilient multi-stage lab report & prescription extraction with OCR fallback
- **Amazon SNS & SMTP (Nodemailer)** — Emergency SOS alerts & rich HTML clinical summary emails with 24-hour presigned report links
- **Amazon Lex V2 & Alexa Skills Kit** — Bilingual (`en_IN` & `hi_IN`) conversational and hands-free voice medicine checks
- **AWS SAM & AWS Infrastructure Composer** — Infrastructure-as-Code & visual serverless architecture design
