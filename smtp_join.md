# SMTP (Nodemailer) Email Alerts Join Guide (`smtp_join.md`)

How to connect **AWS Lambda + SMTP (Nodemailer)** direct email alerts to the **Ashwini Kumar Shivir (ASH)** frontend (replaces AWS SES — no SES sandbox or domain verification needed).

The frontend already calls:
- `POST /alerts/email` — sends real email via Nodemailer SMTP (if not deployed yet, it falls back cleanly to a crisp **DEMO** notification banner on the dashboard).

Nothing inside `backend/` was modified. Drop [`smtp_handler.mjs`](./smtp_handler.mjs) into `backend/` and follow the 4 steps below.

---

## Step 1 — Move the handler into `backend/`

Copy [`smtp_handler.mjs`](./smtp_handler.mjs) to:

```text
backend/src/handlers/smtp_alerts.mjs
```

---

## Step 2 — Install `nodemailer` in `backend/`

```bash
cd backend
npm install nodemailer
```

---

## Step 3 — Get SMTP credentials (e.g., Gmail App Password)

For **Gmail** (easiest for hackathons):
1. Turn on **2-Step Verification** on the Google account you want to send from.
2. Go to **Google Account → Security → App passwords**.
3. Create an app password named `ASH Alerts` and copy the 16-character password (no spaces).
4. Use:
   - `SMTP_HOST`: `smtp.gmail.com`
   - `SMTP_PORT`: `465`
   - `SMTP_SECURE`: `true`
   - `SMTP_USER`: `your-gmail@gmail.com`
   - `SMTP_PASS`: `<16-char app password>`
   - `SMTP_FROM_EMAIL`: `your-gmail@gmail.com`

*(Works with any SMTP provider too — Outlook, Zoho, Brevo, Mailtrap, etc.)*

---

## Step 4 — Paste into `backend/template.yaml`

### 4a. Add under `Parameters:`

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
    Description: SMTP login email / username

  SmtpPass:
    Type: String
    NoEcho: true
    Default: ''
    Description: SMTP password or Gmail 16-char App Password

  SmtpFromEmail:
    Type: String
    Default: ''
    Description: Sender email address (defaults to SmtpUser if left blank)
```

### 4b. Add under `AshHttpApi → Properties → RouteSettings:`

```yaml
        "POST /alerts/email":
          ThrottlingBurstLimit: 5
          ThrottlingRateLimit: 2
```

### 4c. Add under `Resources:` (right next to `AlertsFunction`)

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

### 4d. Deploy with SAM

```bash
cd backend
sam build
sam deploy --parameter-overrides \
  SmtpHost="smtp.gmail.com" \
  SmtpPort="465" \
  SmtpUser="your-gmail@gmail.com" \
  SmtpPass="your-16-char-app-password" \
  SmtpFromEmail="your-gmail@gmail.com"
```

> **Security tip:** For production, store `SMTP_PASS` in **AWS Secrets Manager** or **SSM Parameter Store (`SecureString`)** instead of passing it as a CloudFormation parameter.

---

## Quick Test (after deploying)

```bash
TOKEN="<cognito_id_token>"
API="https://hi6kbm2vj7.execute-api.ap-south-1.amazonaws.com/dev"

curl -s -X POST "$API/alerts/email" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "toEmail": "recipient@example.com",
    "memberName": "Sunita",
    "subject": "ASH Health Reminder: Evening BP Tablet",
    "message": "Time for Evening BP tablet (8:30 PM).",
    "priority": "normal"
  }'
```

Expected response:

```json
{
  "ok": true,
  "messageId": "<...@gmail.com>",
  "toEmail": "recipient@example.com",
  "source": "SMTP (Nodemailer)"
}
```

---

## Dashboard Behavior

| Channel | Behavior |
| --- | --- |
| **SMS (SNS)** | Phone number kept; **Demo SMS** shows a crisp animated **DEMO** card on the dashboard. |
| **Alexa** | Add/enable/pause/delete Echo devices; unconfigured Alexa shows a **DEMO** card on the dashboard. |
| **Email (SMTP / Nodemailer)** | **Send email** calls `POST /alerts/email`. Shows **SENT** once deployed, or falls back cleanly to a **DEMO** card. |
| **Emergency SOS** | Immediately shows an urgent animated **DEMO** SOS card on the dashboard (and emails via SMTP once deployed). |

*(No frontend `.env` changes needed — uses existing `VITE_API_BASE_URL`.)*
