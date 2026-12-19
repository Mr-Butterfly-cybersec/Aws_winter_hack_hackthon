# BDA Join Guide (`bda_join.md`)

How to connect **Amazon Bedrock Data Automation (BDA)** + optional **Amazon Bedrock (`Converse`)** to the already-built **Ashwini Kumar Shivir (ASH)** frontend.

The frontend now supports:
- **Store only (no scan)** vs **Scan with BDA & store** right inside the Add Record modal
- **Strict JSON validation & Indian date normalization** (`DD/MM/YYYY` → `YYYY-MM-DD`, auto status inference, duplicate marker dedupe)
- **Correct family member guarantee** (`memberId` + `recordId` echoed back, `patientName` mismatch warning with 1-click member switch)
- **Optional prescription hints** (`detectedAllergies[]`, `detectedMedications[]`) with review checkboxes
- **JSON tools** (Copy current JSON / Paste BDA JSON to test instantly)
- **Dynamic multi-marker chart** in Analytics

Nothing inside `backend/` was modified. Drop the standalone handler [`bda_handler.mjs`](./bda_handler.mjs) into `backend/` and follow the 5 steps below.

---

## Flow Overview

```text
Frontend (Add Record modal)
   ├── User chooses "Store only (no scan)"
   │      └── Uploads to S3 + saves metadata to DynamoDB (no BDA call)
   │
   └── User chooses "Scan with BDA & store" (or clicks "Scan with BDA" later)
          ▼
POST /records/extract  { s3Key, memberId, memberName, recordId, scan: true }
   │  (if scan: false → returns 200 { status: "SKIPPED" })
   │  1. Validates s3Key starts with `${householdId}/` & allowed extension
   │  2. Calls BDA InvokeDataAutomationAsync
   │  3. Saves BDAJOB#<jobId> with memberId, memberName, recordId in DynamoDB
   ▼
202 { jobId, invocationArn, memberId, recordId, status: "IN_PROGRESS" }
   │
   │  Frontend polls every 3s (race-safe with job token + recordId check)
   ▼
GET /records/extract/{jobId}   (or GET /records/extract?recordId=<id> to recover latest job)
   │  1. Calls BDA GetDataAutomationStatus
   │  2. On Success, reads output JSON from S3
   │  3. Calls Bedrock Converse (if BEDROCK_MODEL_ID set) to normalize synonyms & extract patientName/vitals/markers/allergies/meds
   │  4. Caches extracted JSON in DynamoDB
   ▼
200 { jobId, memberId, recordId, status: "COMPLETED", extracted: { ... } }
   │
   ▼
User verifies member & clicks "Confirm & save to graphs"
   ├── PUT  /records/{id}   (saves memberId, summary, markers[], scanStatus: "scanned")
   ├── POST /vitals         (optional — saves BP, sugar, HR, weight for selected member)
   ├── POST /allergies      (optional — checked allergy hints)
   └── POST /medicines      (optional — checked medicine hints)
```

---

## Step 1 — Move the handler into `backend/`

Copy [`bda_handler.mjs`](./bda_handler.mjs) to:

```text
backend/src/handlers/extract.mjs
```

---

## Step 2 — Install the 2 AWS SDK v3 packages in `backend/`

```bash
cd backend
npm install @aws-sdk/client-bedrock-data-automation-runtime @aws-sdk/client-bedrock-runtime
```

---

## Step 3 — Create the BDA Project in AWS Console (`ap-south-1` Mumbai)

1. Open **Amazon Bedrock → Data Automation** in **`ap-south-1` (Mumbai)**.
2. Click **Create project** (e.g., `ash-lab-reports`).
3. Choose one mode:
   - **Recommended (best for Indian lab reports):** Keep **Standard Output** enabled (extracts markdown/tables) and set `BEDROCK_MODEL_ID` below (e.g., `apac.amazon.nova-lite-v1:0` or your enabled Claude/Nova model ID).
   - **Optional (single-step Blueprint):** Create a **Custom Blueprint** matching the JSON schema in Step 5, attach it to the project, and leave `BEDROCK_MODEL_ID` blank.
4. Copy:
   - **Project ARN** → `BdaProjectArn`
   - **Data Automation Profile ARN** (if required in your account/region) → `BdaProfileArn`
5. Under **Amazon Bedrock → Model access**, verify your chosen model is enabled (if using `BEDROCK_MODEL_ID`).

---

## Step 4 — Paste into `backend/template.yaml`

### 4a. Add under `Parameters:`

```yaml
  BdaProjectArn:
    Type: String
    Default: ''
    Description: Amazon Bedrock Data Automation Project ARN

  BdaProfileArn:
    Type: String
    Default: ''
    Description: Optional BDA Data Automation Profile ARN (set if required by region/account)

  BedrockModelId:
    Type: String
    Default: 'apac.amazon.nova-lite-v1:0'
    Description: Optional Bedrock Converse model ID to normalize lab markers (leave blank if using a Custom Blueprint only)
```

### 4b. Add under `AshHttpApi → Properties → RouteSettings:`

```yaml
        "POST /records/extract":
          ThrottlingBurstLimit: 5
          ThrottlingRateLimit: 2
```

### 4c. Add under `Resources:` (right next to `UploadsFunction`)

```yaml
  ExtractRecordFunction:
    Type: AWS::Serverless::Function
    Properties:
      CodeUri: .
      Handler: src/handlers/extract.handler
      Timeout: 30
      Environment:
        Variables:
          TABLE_NAME: !Ref AshHealthTable
          BUCKET_NAME: !Ref AshDocumentsBucket
          BDA_PROJECT_ARN: !Ref BdaProjectArn
          BDA_PROFILE_ARN: !Ref BdaProfileArn
          BDA_STAGE: LIVE
          BEDROCK_MODEL_ID: !Ref BedrockModelId
          BEDROCK_REGION: !Ref AWS::Region
      Policies:
        - DynamoDBCrudPolicy:
            TableName: !Ref AshHealthTable
        - S3CrudPolicy:
            BucketName: !Ref AshDocumentsBucket
        - Statement:
            - Sid: BdaInvokeAndStatus
              Effect: Allow
              Action:
                - bedrock:InvokeDataAutomationAsync
                - bedrock:GetDataAutomationStatus
              Resource: '*'
            - Sid: BedrockConverseNormalize
              Effect: Allow
              Action:
                - bedrock:InvokeModel
              Resource: '*'
      Events:
        StartExtraction:
          Type: HttpApi
          Properties:
            ApiId: !Ref AshHttpApi
            Path: /records/extract
            Method: POST
        GetExtractionByRecord:
          Type: HttpApi
          Properties:
            ApiId: !Ref AshHttpApi
            Path: /records/extract
            Method: GET
        GetExtractionStatus:
          Type: HttpApi
          Properties:
            ApiId: !Ref AshHttpApi
            Path: /records/extract/{jobId}
            Method: GET
```

### 4d. Deploy with SAM

```bash
cd backend
sam build
sam deploy --parameter-overrides BdaProjectArn="arn:aws:bedrock:ap-south-1:<ACCOUNT_ID>:data-automation-project/<ID>"
```

*(Optionally narrow IAM `Resource:` ARNs to your specific BDA project/profile and Bedrock model ARN before `prod`.)*

---

## Step 5 — Expected JSON Schema

```json
{
  "memberId": "mem-123",
  "patientName": "Sunita",
  "category": "Lab Report",
  "provider": "Dr Lal PathLabs",
  "date": "2026-12-19",
  "summary": "Fasting glucose mildly elevated; Vitamin D low; lipids within range.",
  "vitals": {
    "date": "2026-12-19",
    "systolic": 128,
    "diastolic": 82,
    "sugar": 108,
    "heartRate": 74,
    "weight": 68
  },
  "markers": [
    {
      "name": "LDL",
      "value": 112,
      "unit": "mg/dL",
      "normalRange": "< 100",
      "status": "high"
    },
    {
      "name": "Vitamin D",
      "value": 19,
      "unit": "ng/mL",
      "normalRange": "30-100",
      "status": "low"
    }
  ],
  "detectedAllergies": [
    {
      "allergen": "Penicillin",
      "type": "Medicine",
      "severity": "Moderate",
      "reaction": "Skin rash"
    }
  ],
  "detectedMedications": [
    {
      "name": "Metformin",
      "dosage": "500 mg",
      "frequency": "Twice daily",
      "purpose": "Glycemic control"
    }
  ],
  "warnings": [],
  "source": "Amazon BDA + Bedrock Converse"
}
```

---

## Quick Test (after deploying)

```bash
TOKEN="<cognito_id_token>"
API="https://hi6kbm2vj7.execute-api.ap-south-1.amazonaws.com/dev"

# 1. Start extraction
curl -s -X POST "$API/records/extract" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"s3Key":"<householdId>/records/<memberId>/sample-lab.pdf","memberId":"<memberId>","memberName":"Sunita","recordId":"<recordId>","scan":true}'

# 2. Skip scan test
curl -s -X POST "$API/records/extract" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"s3Key":"<householdId>/records/<memberId>/sample-lab.pdf","memberId":"<memberId>","recordId":"<recordId>","scan":false}'

# 3. Poll until COMPLETED
curl -s "$API/records/extract/<jobId>" \
  -H "Authorization: Bearer $TOKEN"

# 4. Recover latest job for a record
curl -s "$API/records/extract?recordId=<recordId>" \
  -H "Authorization: Bearer $TOKEN"
```

---

## Security & Edge Cases Handled

- **Household isolation:** Rejects any `s3Key` outside `${householdId}/` (`403`) and scopes every `BDAJOB#` read/query strictly to the caller's Cognito `householdId`.
- **Correct member guard:** Returns `memberId` + `recordId` on every response, plus `patientName` so the UI flags if a mom's lab report was accidentally uploaded under dad's profile.
- **Imaging scans (e.g. `chest_xray.jpg`):** BDA only extracts printed text/tables — if no numeric markers or vitals are found, the handler adds a friendly `warnings[]` note instead of inventing values.
- **S3 cleanup:** Outputs land in `${householdId}/bda-results/${jobId}/` and are automatically cleaned up by the bucket's 90-day lifecycle rule.
- **No frontend env changes needed:** Frontend already uses `${VITE_API_BASE_URL}/records/extract`.
