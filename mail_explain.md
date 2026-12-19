# Mail Handler Setup Guide (`mail_explain.md`)

A simple, step-by-step guide for connecting **direct email alerts** in **Ashwini Kumar Shivir (ASH)** using **AWS Lambda + SMTP (Nodemailer)**.

> **Why Nodemailer SMTP instead of AWS SES?**
> AWS SES starts in sandbox mode and requires domain/recipient verification. **Nodemailer + SMTP** (e.g., Gmail App Password, Outlook, Zoho, Brevo, or Mailtrap) sends real HTML emails to any address immediately — no sandbox approval needed.

---

## 1. What the frontend already does

Every alert in the app (Medicine reminders, Winter Special weather advisories, Critical Care threshold alerts, CPCB pollution alerts, and Emergency SOS) already calls:

```http
POST ${VITE_API_BASE_URL}/alerts/email
Authorization: Bearer <Cognito ID Token>
Content-Type: application/json
```

**Request body sent by the frontend:**
```json
{
  "toEmail": "family-member@example.com",
  "memberName": "Sunita",
  "subject": "ASH Health Alert: Evening BP tablet",
  "message": "Reminder for Sunita: Evening BP tablet at 8:30 PM.",
  "priority": "normal"
}
```
(`priority` is either `"normal"` or `"urgent"`.)

**Expected JSON response (`200 OK`):**
```json
{
  "ok": true,
  "messageId": "<unique-message-id@gmail.com>",
  "toEmail": "family-member@example.com",
  "source": "SMTP (Nodemailer)"
}
```

- **Before you deploy this Lambda:** The frontend automatically catches the missing route and shows a clean animated **`DEMO`** notification banner on the dashboard so nothing breaks.
- **After you deploy this Lambda:** The frontend automatically starts showing **`SENT`** and delivers real formatted emails to the inbox (and logs every email into DynamoDB under `ALERTLOG#`).

*(No frontend changes or `.env` edits are needed!)*

---

## 2. Copy the ready-made handler into `backend/`

A complete, syntax-checked handler is already waiting at the repo root: [`smtp_handler.mjs`](./smtp_handler.mjs).

Copy it to:
```text
backend/src/handlers/smtp_alerts.mjs
```

What [`smtp_handler.mjs`](./smtp_handler.mjs) already handles:
- `OPTIONS` CORS preflight
- Email format validation (`400` on invalid email) & non-empty message check
- HTML escaping (`escapeHtml`) to prevent XSS in email bodies
- Normal vs **URGENT SOS** styled email template (plain text + HTML)
- Warm-container Nodemailer transporter caching (faster repeat sends)
- DynamoDB `ALERTLOG#` audit entry scoped to the caller's Cognito `householdId`
- Clear `500` error messages if env vars are missing

---

## 3. Install `nodemailer` in `backend/`

```bash
cd backend
npm install nodemailer
```

*(Note: `nodemailer` has zero native binaries, so it works smoothly on Lambda `nodejs22.x` `arm64`.)*

---

## 4. Create SMTP Credentials (Gmail App Password example)

1. Open the Google account you want to send emails from.
2. Turn on **2-Step Verification** (*Google Account → Security → 2-Step Verification*).
3. Go to **Google Account → Security → App passwords**.
4. Create a new password named `ASH Alerts`.
5. Copy the **16-character password** (remove spaces).

Use these values:

| Variable | Value (Gmail SSL) | Value (Gmail STARTTLS) |
| --- | --- | --- |
| `SMTP_HOST` | `smtp.gmail.com` | `smtp.gmail.com` |
| `SMTP_PORT` | `465` | `587` |
| `SMTP_SECURE` | `true` | `false` |
| `SMTP_USER` | `your-sender@gmail.com` | `your-sender@gmail.com` |
| `SMTP_PASS` | `<16-char app password>` | `<16-char app password>` |
| `SMTP_FROM_EMAIL` | `your-sender@gmail.com` | `your-sender@gmail.com` |

*(You can also swap in Zoho, Outlook, Brevo, or Mailtrap by changing `SMTP_HOST` and `SMTP_PORT`.)*

---

## 5. Wire into `backend/template.yaml`

### 5a. Add under `Parameters:`
```yaml
  SmtpHost:
    Type: String
    Default: 'smtp.gmail.com'
    Description: SMTP server hostname

  SmtpPort:
    Type: String
    Default: '465'
    Description: SMTP port (465 for SSL, 587 for STARTTLS)

  SmtpUser:
    Type: String
    Default: ''
    Description: SMTP login username / email

  SmtpPass:
    Type: String
    NoEcho: true
    Default: ''
    Description: SMTP password or Gmail 16-char App Password

  SmtpFromEmail:
    Type: String
    Default: ''
    Description: Sender email address (defaults to SmtpUser if blank)
```

### 5b. Add under `AshHttpApi → Properties → RouteSettings:`
```yaml
        "POST /alerts/email":
          ThrottlingBurstLimit: 5
          ThrottlingRateLimit: 2
```

### 5c. Add under `Resources:` (right next to `AlertsFunction`)
```yaml
  SmtpAlertsFunction:
    Type: AWS::Serverless::Function
    Properties:
      CodeUri: .
      Handler: src/handlers/smtp_alerts.handler
      Timeout: 20
      Environment:
        Variables:
          TABLE_NAME: !Ref AshHealthTable
          SMTP_HOST: !Ref SmtpHost
          SMTP_PORT: !Ref SmtpPort
          SMTP_USER: !Ref SmtpUser
          SMTP_PASS: !Ref SmtpPass
          SMTP_FROM_EMAIL: !Ref SmtpFromEmail
      Policies:
        - DynamoDBCrudPolicy:
            TableName: !Ref AshHealthTable
      Events:
        SendEmailAlert:
          Type: HttpApi
          Properties:
            ApiId: !Ref AshHttpApi
            Path: /alerts/email
            Method: POST
```

---

## 6. Deploy with SAM

```bash
cd backend
sam build
sam deploy --parameter-overrides \
  SmtpHost="smtp.gmail.com" \
  SmtpPort="465" \
  SmtpUser="your-sender@gmail.com" \
  SmtpPass="YOUR_16_CHAR_APP_PASSWORD" \
  SmtpFromEmail="your-sender@gmail.com"
```

> **Security tip for production:** Do not commit real passwords to Git. For production, store `SMTP_PASS` in **AWS Secrets Manager** or **SSM Parameter Store (`SecureString`)**.

---

## 7. Quick Test (`curl`)

```bash
TOKEN="<cognito_id_token>"
API="https://hi6kbm2vj7.execute-api.ap-south-1.amazonaws.com/dev"

# Normal reminder email
curl -s -X POST "$API/alerts/email" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "toEmail": "recipient@example.com",
    "memberName": "Sunita",
    "subject": "ASH Health Alert: Evening BP Tablet",
    "message": "Time for Evening BP tablet (8:30 PM).",
    "priority": "normal"
  }'

# Urgent SOS email test
curl -s -X POST "$API/alerts/email" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "toEmail": "recipient@example.com",
    "memberName": "Rajesh",
    "subject": "URGENT SOS: Low SpO2 Detected",
    "message": "SpO2 89% recorded. Please check immediately.",
    "priority": "urgent"
  }'
```

---

## 8. Troubleshooting

| Error | Fix |
| --- | --- |
| `500 SMTP_USER and SMTP_PASS ... not configured` | Pass `SmtpUser` and `SmtpPass` in `sam deploy --parameter-overrides` (or Lambda Console → Environment variables). |
| `Invalid login: 535-5.7.8` (`EAUTH`) | You used your normal Gmail password instead of a **16-char App Password** (2-Step Verification must be enabled). |
| `Connection timeout` (`ETIMEDOUT`) | Confirm Lambda is **not** inside a private VPC without NAT, and `Timeout: 20` is set. Try port `587` (`SMTP_SECURE=false`). |
| `401 Unauthorized` | Make sure the `Authorization: Bearer <Cognito ID Token>` header is present and not expired. |
| Email lands in spam | Normal for first test from Gmail; mark "Not spam" or switch to a custom domain SMTP (Brevo/Zoho/Resend SMTP) for production. |

---

## Companion Handler Reminder

If you're also attaching the lab-report OCR extractor, see [`bda_join.md`](./bda_join.md) and [`bda_handler.mjs`](./bda_handler.mjs) (`POST /records/extract`, `GET /records/extract/{jobId}`).
