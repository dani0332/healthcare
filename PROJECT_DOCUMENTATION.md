# WellunaCare Technical Documentation

Welluna is a comprehensive, production-grade digital platform designed to help families coordinate care for their loved ones (elders). It enables tracking medications, vitals, daily check-ins, medical contacts, appointments, and bills, as well as real-time coordination through a secure Care Circle and Care Feed. It also features a public emergency responder dashboard (**LunaTag™**) and a contextual AI assistant.

---

## 1. Project Overview

Welluna is built using a modern **decoupled client-server architecture**:
- **Frontend Client**: A responsive web application built with Next.js (React 19) that interfaces with the backend.
- **Backend API Server**: A high-performance REST and WebSocket API built with NestJS (Node.js/Express) and powered by TypeORM (PostgreSQL).

```mermaid
graph TD
    subgraph FE ["Frontend Client (Next.js)"]
        UI["User Interface and Pages"]
        WS_Client["Socket.io-client"]
    end

    subgraph BE ["Backend Server (NestJS)"]
        AuthGuard["JWT Passport Auth"]
        Controller["REST Controller Layer"]
        WS_Gateway["Socket.io WebSocket Gateway"]
        Service["Service Layer"]
        ORM["TypeORM ORM"]
    end

    subgraph Infra ["Infrastructure"]
        DB[("AWS RDS PostgreSQL")]
        S3[("AWS S3 / MinIO Storage")]
        ClaudeAPI["Anthropic Claude API"]
        SendGrid["SendGrid SMTP Service"]
    end

    UI -->|HTTP REST Requests| AuthGuard
    AuthGuard --> Controller
    WS_Client -->|WebSockets Port 4000| WS_Gateway
    Controller --> Service
    WS_Gateway --> Service
    Service --> ORM
    ORM --> DB
    Service -->|S3 Upload/Presigned URL| S3
    Service -->|Excluded-AI Context and Chats| ClaudeAPI
    Service -->|Notifications and Reminders| SendGrid
```

### Purpose of Each Major Component
1. **Frontend Client**: Serves the user interface for both care administrators and emergency responders. It manages global state via Redux Toolkit and updates real-time content via Socket.IO events.
2. **Backend API Server**: Exposes secure JSON REST endpoints for CRUD operations and coordinates WebSockets for the chat feed. It enforces asymmetric JWT auth and role-based permissions.
3. **Database (PostgreSQL)**: Serves as the single source of truth, persisting user records, medical information, care logs, audit trails, and configuration details.
4. **Object Storage (S3/MinIO)**: Securely stores uploaded medical documents and care profile pictures.
5. **AI Integration**: Connects with Anthropic's Claude API to provide warm, contextual support based on patient records.

---

## 2. Technology Stack

Welluna is built with the following core technologies:

| Category | Component / Library | Version / Detail |
|---|---|---|
| **Core Framework (Frontend)** | Next.js | v15.0+ (React 19) |
| **Core Framework (Backend)** | NestJS | v11.0+ (TypeScript / Express) |
| **Programming Language** | TypeScript | v6.0+ (Strict Type-Safety) |
| **Database ORM** | TypeORM | Latest |
| **Styling** | TailwindCSS | v4.3+ (PostCSS Integration) |
| **State Management** | Redux Toolkit | Latest |
| **Real-time Engine** | Socket.IO | v4.8+ (WebSockets / HTTP Fallback) |
| **API Client** | Axios | Latest |
| **Form Handling** | React Hook Form & Zod | Latest (Schema-based validation) |
| **UI Components & Charts** | Recharts, Sonner, Lucide Icons | Premium dashboards & micro-animations |
| **Package Manager** | npm | Built-in |
| **Build Tools** | Next Compiler / Nest CLI / ts-node | Native bundlers |
| **Hosting Platform(s)** | Vercel (Frontend), AWS ECS / Elastic Beanstalk (Backend) | Production-ready multi-tier |

---

## 3. Database

Welluna uses **PostgreSQL** as its database technology, hosted on **AWS RDS** in production.

### Schema Overview & Database Tables
The database consists of 26 core tables managed by TypeORM entities. They are detailed below:

```mermaid
erDiagram
    users ||--o| user_preferences : has
    users ||--o| user_guide_progress : has
    users ||--o{ terms_acceptances : accepts
    users ||--o{ user_security_tokens : has
    users ||--o| subscriptions : owns
    users ||--o{ care_profiles : owns

    care_profiles ||--o{ care_circle_members : coordinates
    care_profiles ||--o{ medications : tracked
    care_profiles ||--o{ vitals : logged
    care_profiles ||--o{ appointments : scheduled
    care_profiles ||--o{ documents : stores
    care_profiles ||--o{ notes : feeds
    care_profiles ||--o{ daily_checkins : submits
    care_profiles ||--o{ symptom_journal : logs
    care_profiles ||--o{ bills : records
    care_profiles ||--o{ contacts : holds
    care_profiles ||--o{ todos : registers
    care_profiles ||--o{ preventive_care : seeds
```

### Table Descriptions & Relationships

1. **`users`**: Contains account login credentials, verification state, MFA configurations, and subscription keys.
   - *Relationships*: One-to-One with `user_preferences`, `user_guide_progress`, `subscriptions`. One-to-Many with `terms_acceptances`, `user_security_tokens`, and `care_profiles`.
2. **`care_profiles`**: Represents the individual receiving care (e.g., an elderly parent or patient).
   - *Columns*: Name, birthdate, blood type, allergies, conditions, S3 photo keys, and emergency contacts.
   - *Relationships*: Many-to-One with `users` (owner). One-to-Many with all care modules (Medications, Vitals, etc.).
3. **`care_circle_members`**: Tracks authorized family members or caregivers who have access to a specific profile.
   - *Columns*: Email, role (`admin`, `editor`, `caregiver`, `viewer`), invite tokens, and status (`pending`, `active`).
   - *Relationships*: Many-to-One with `care_profiles` and `users` (null if not yet registered).
4. **`medications`**: Prescribed drugs for the care profile.
   - *Columns*: Name, dosage, frequency, uses, side effects, refill dates, prescribing doctor, and status.
5. **`medication_doses`**: History of when medications were taken (for adherence tracking).
6. **`vitals`**: Health readings like blood pressure, blood sugar, weight, oxygen, temperature, and heart rate.
7. **`appointments`**: Medical visits, checkups, and reminder states.
8. **`documents`**: PDF files or medical records uploaded to S3 storage.
9. **`notes`**: Shared messages, updates, and pins in the real-time Care Feed.
10. **`daily_checkins`**: Daily status updates (mood, appetite, sleep, and medication intake confirmation).
11. **`symptom_journal`**: Logs of physical symptoms with duration, severity, and photo attachments.
12. **`bills`**: Tracked medical bills, utilities, and prescription expenses.
13. **`contacts`**: Local medical contacts, pharmacies, and legal representatives.
14. **`todos`**: Checklist tasks assigned to care circle members.
15. **`preventive_care`**: Seeded screenings and recommendation checklist items.
16. **`qr_visibility`**: Configuration settings determining which fields are public on the LunaTag™ emergency card.
17. **`well_wishes`**: Short supportive notes left by care circle members (with moderation rules).
18. **`ai_conversations`**: Audit transcripts of user interactions with the Claude AI assistant.
19. **`medical_condition_catalog`**: Pre-seeded static medical directory for autocomplete.
20. **`allergy_catalog`**: Pre-seeded static allergy directory for autocomplete.
21. **`audit_logs`**: Append-only system logs tracing security actions (e.g., changes to roles, logins, billing).

### Database Indexes
To maintain sub-100ms response times, specific multi-column indexing is defined in migration files:
- **`IDX_care_profiles_owner_deleted_created`**: on `care_profiles` (`owner_id`, `deleted_at`, `created_at` DESC) for workspace filtering.
- **`IDX_medications_profile_deleted_created`**: on `medications` (`profile_id`, `deleted_at`, `created_at` DESC).
- **`IDX_appointments_profile_date`**: on `appointments` (`profile_id`, `appointment_date` DESC) for fast schedules.
- **`IDX_todos_profile_status_priority`**: on `todos` (`profile_id`, `status`, `priority` DESC) for checklist queries.
- **`IDX_ai_conversations_user_role_created`**: on `ai_conversations` (`user_id`, `role`, `created_at` DESC) to retrieve histories.

### Migrations & Seed Data
- Migrations are managed inside [backend/src/database/migrations](file:///d:/projects/WellunaCare/WellunaCare/backend/src/database/migrations).
- Database scripts like `run-aws-migrations.js` run migrations in a single secure transaction.
- Static catalogs for medical conditions (21 entries including Alzheimer's, Diabetes, Hypertension) and allergies (16 entries including Penicillin, Latex, Peanuts) are pre-seeded automatically during the initial schema migrations.

---

## 4. Authentication & User Management

Welluna implements enterprise-grade authentication:

```mermaid
sequenceDiagram
    autonumber
    actor User as Caregiver
    participant FE as Next.js Client
    participant Auth as NestJS Auth Module
    participant DB as PostgreSQL DB

    User->>FE: Enters credentials and Submits
    FE->>Auth: POST /api/v1/auth/login
    Auth->>DB: Check password hash bcrypt
    alt Password Invalid
        Auth-->>FE: HTTP 401 Unauthorized
    else Password Valid
        alt MFA Enabled
            Auth-->>FE: Return login_challenge token
            User->>FE: Enters TOTP code
            FE->>Auth: POST /api/v1/auth/verify-login-mfa
            Auth->>Auth: Validate code via speakeasy
        else MFA Disabled
            Auth->>Auth: Issue RS256 JWT tokens
        end
        Auth-->>FE: Set HTTP-Only access and refresh cookies
    end
```

### Supported Login Methods & MFA
1. **Standard Credentials**: Email and password checked via `bcrypt` (12 salt rounds).
2. **Multi-Factor Authentication (MFA)**: Built with `speakeasy` using standard TOTP algorithms. Users scan a QR code during setup and verify with an app (like Google Authenticator).
3. **Login Verification Codes**: When configured, email-based backup tokens are sent via SMTP, verified using `user_security_tokens` (`SecurityTokenPurpose.LOGIN_VERIFICATION`).

### Password Reset & Email Verification Flow
- **Email Verification**: Upon registration, an email is dispatched containing a verification token. When clicked, it calls `POST /api/v1/auth/verify-email`, marking the account as verified and issuing a session.
- **Password Reset**: If a user forgets their password, a request generates a token (`SecurityTokenPurpose.PASSWORD_RESET`) valid for 1 hour. This token is emailed as a secure action link. On submit, the password is reset, and **all active sessions are immediately revoked**.

### User Roles and Permissions
Welluna uses a role-based access control (RBAC) model inside the Care Circle:

| Role | Permissions |
|---|---|
| **Owner** | Full admin rights over the profile, owns the subscription, and can delete the profile. |
| **Admin** | Full coordination privileges, can invite new members, change roles, or remove members. |
| **Editor** | Can edit, add, or update care details (medications, vitals, check-ins), but cannot manage circle settings. |
| **Caregiver**| Can log daily checklist items, vitals, write notes on the feed, but cannot change prescriptions or plans. |
| **Viewer** | Read-only access to vitals, calendar, medications, and documents. |

---

## 5. Backend Services

### REST and WebSocket APIs
- **REST API**: NestJS routes with automatic JSON body validation via `class-validator` DTOs.
- **WebSocket Gateway**: Configured on namespace `/care-circle` inside [care-feed-websocket.gateway.ts](file:///d:/projects/WellunaCare/WellunaCare/backend/src/modules/care-feed/care-feed-websocket.gateway.ts). It handles connections via HTTP polling fallbacks or raw WebSockets, verifying cookies for JWT credentials.

### File Storage Service
- Welluna features a **lightweight, dependency-free S3 file client** implemented in [storage.service.ts](file:///d:/projects/WellunaCare/WellunaCare/backend/src/modules/storage/storage.service.ts).
- To keep the backend bundle small and compatible with edge runtimes, the storage engine **does not use the AWS SDK**. Instead, it manually computes **AWS Signature Version 4** headers using raw Node.js `crypto` HMAC hashes, issuing `fetch` HTTP requests directly to the bucket endpoint.
- Support is included for local **MinIO** environments (using path-style endpoint queries) and production **AWS S3** buckets.
- **Security**: Uploads enforce Server-Side Encryption (`AES256` headers) and return secure presigned download links valid for 1 hour.

### Email Services
- **SMTP Provider**: Integrated with **SendGrid API** (using raw HTTPS requests to `/v3/mail/send` for maximum performance).
- **Template Operations**: Supports HTML/Text emails for verification, password resets, care invitations, and appointment reminders.
- **Fallback**: Fallback SMTP relay support is included. During local development, if API credentials are not active, the system logs emails to the terminal console as warnings (`[MAIL PREVIEW] To: ... Link: ...`).

---

## 6. Environment Configuration

### Backend Environment Variables (`backend/.env.example`)

| Variable | Description | Default / Example |
|---|---|---|
| `NODE_ENV` | Running environment (`development`, `production`, `test`) | `development` |
| `PORT` | Listening port for the API server | `4000` |
| `DATABASE_URL` | Main database URL connection string | `postgresql://...` |
| `DATABASE_SSL` | Enable SSL encryption for PostgreSQL connection | `true` |
| `DATABASE_LOGGING`| Output database queries to backend logs | `false` |
| `FRONTEND_URL` | URL of the frontend application (for CORS) | `http://localhost:3000` |
| `REDIS_URL` | Redis server connection endpoint | `redis://localhost:6379` |
| `STORAGE_DRIVER` | File storage driver to load (`s3`, `local`) | `s3` |
| `S3_ENDPOINT` | Local storage endpoint url (empty for AWS S3) | `http://localhost:9000` |
| `S3_BUCKET` | Destination S3 Bucket Name | `wellunacare-staging-documents` |
| `S3_ACCESS_KEY_ID`| Access Key ID credential | `REPLACE_WITH_AWS_KEY` |
| `S3_SERVER_SIDE_ENCRYPTION` | Encryption type on S3 uploads | `AES256` |
| `SENDGRID_API_KEY`| SendGrid HTTP v3 Authorization key | `SG...` |
| `SENDGRID_FROM_EMAIL`| Sender identity | `Welluna <noreply@getwelluna.com>` |
| `JWT_PRIVATE_KEY` | RS256 RSA private key (Base64 or PEM) | `base64-encoded-rsa-key` |
| `JWT_PUBLIC_KEY` | RS256 RSA public key for verification | `base64-encoded-rsa-pub` |
| `JWT_ACCESS_EXPIRY`| Access token cookie shelf-life | `15m` |
| `JWT_REFRESH_EXPIRY`| Refresh token database shelf-life | `7d` |
| `COOKIE_SECURE` | Set secure flag on cookies (HTTPS) | `false` (dev) / `true` (prod) |
| `COOKIE_SAMESITE` | Cookie validation policy | `strict` |
| `BCRYPT_SALT_ROUNDS`| Cost factor of password hashing | `12` |
| `APP_ENCRYPTION_KEY`| 32-byte key for encrypting patient field data | `base64-encoded-key` |
| `TURNSTILE_SECRET_KEY`| Cloudflare Turnstile private validator token | `REPLACE_WITH_SECRET` |
| `ANTHROPIC_API_KEY`| Anthropic SDK authorization key | `REPLACE_WITH_CLAUDE_KEY` |
| `AI_MODEL` | Claude model engine | `claude-sonnet-4-20250514` |

### Frontend Environment Variables (`frontend/.env.example`)

| Variable | Description | Default / Example |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | Backend URL (used by Next server side fetches) | `http://localhost:4000` |
| `NEXT_PUBLIC_APP_URL` | Address of this frontend application | `http://localhost:3000` |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Cloudflare Turnstile public key | `REPLACE_WITH_SITE_KEY` |

---

## 7. Project Structure

WellunaCare's workspace is divided into two distinct folders in the repository root:

```
WellunaCare/
├── backend/
│   ├── dist/                             # Compiled output directory
│   ├── scripts/                          # DB/S3 diagnostics & bootstrap scripts
│   ├── src/
│   │   ├── config/                       # Configuration mapping modules
│   │   ├── database/                     # Migration scripts & compatibility engines
│   │   ├── modules/                      # App features, logic, and controllers
│   │   │   ├── auth/                     # Session & registration controller
│   │   │   ├── care-feed/                # Live feeds and WebSocket gateways
│   │   │   ├── storage/                  # Asymmetric signature S3 engines
│   │   │   └── ... (30 individual modules)
│   │   └── main.ts                       # Entry point script
│   ├── package.json
│   └── tsconfig.json
│
├── frontend/
│   ├── public/                           # Static assets, logos, and icons
│   ├── scripts/                          # Cache cleaners and packaging helpers
│   ├── src/
│   │   ├── app/                          # Next.js page routers & layouts
│   │   │   ├── (auth)/                   # Login, signup, MFA pages
│   │   │   ├── (protected)/              # Dashboards, symptom logs, vitals
│   │   │   ├── (public)/                 # HIPAA, TOS, Careers pages
│   │   │   └── emergency/                # LunaTag™ emergency routing
│   │   ├── components/                   # Resusable React component library
│   │   ├── store/                        # Redux toolkit configuration
│   │   └── lib/                          # API endpoints, clients, helpers
│   ├── package.json
│   └── tsconfig.json
```

### Folder Conventions
- **Modules**: Grouped together inside directories by domains. Each module folder contains its controller (`*.controller.ts`), services (`*.service.ts`), entities (`*.entity.ts`), and schemas.
- **File Naming**: Lowercase kebab-case naming standard (e.g., `care-circle-member.entity.ts`).
- **Next.js Routing**: Folders wrapped in parentheses `(protected)` or `(auth)` group routes logically for layout purposes without modifying the URL path.

---

## 8. Local Development

Follow these steps to set up and run the Welluna workspace locally:

### 1. Prerequisites
- **Node.js**: Version 20.x or newer installed.
- **PostgreSQL**: Local instance running (optional if bootstrap is enabled).
- **Docker**: For starting local services (MinIO, Redis) if needed.

### 2. Local Database Set Up
Welluna provides a helper that compiles and bootstraps a local database cluster automatically:
- Edit the `backend/.env` file.
- Set `KINCARE_BOOTSTRAP_LOCAL_POSTGRES=true`.
- The dev CLI script will automatically download and start a local database cluster in the `backend/.dev-postgres` folder, listening on port `5433` (configured via `KINCARE_DEV_PG_PORT`).

### 3. Backend Setup
1. Navigate to the backend folder:
   ```bash
   cd backend
   ```
2. Install the workspace dependencies:
   ```bash
   npm install
   ```
3. Copy environment settings:
   ```bash
   cp .env.example .env
   ```
4. Build the application and run migrations:
   ```bash
   npm run build
   npm run db:migrate
   ```
5. Run the dev server in watch mode:
   ```bash
   npm run start:dev
   ```

### 4. Frontend Setup
1. Navigate to the frontend folder:
   ```bash
   cd ../frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Copy environment settings:
   ```bash
   cp .env.example .env
   ```
4. Spin up Next.js client:
   ```bash
   npm run dev
   ```
   *The client dashboard will be available at `http://localhost:3000`.*

### 5. Running Tests
To verify implementation logic, execute backend tests via Jest:
```bash
# Execute standard tests
npm run test

# Run real-time websocket verification
node backend/test-websocket-structure.js
```

### Troubleshooting Common Issues
- **Port 4000 Already in Use (`EADDRINUSE`)**: If a backend instance was not shut down cleanly, run `npm run clean:dev` or `node scripts/cleanup-dev-port.js` to kill lingering processes.
- **S3 Connectivity Failures**: If document uploads fail, verify MinIO is running or check S3 credentials by executing `npm run s3:check`.
- **Database Connection Error**: Verify AWS DB settings or run `npm run db:check` to check connection status.

---

## 9. Deployment

WellunaCare uses a two-stage deployment model:

```mermaid
graph LR
    Code[Git Repo] --> Build[Docker Build Stage]
    Build --> Test[Push Frontend & Backend Docker Images to ECR]
    Push --> DeployFE[AWS Frontend & Backend Services To ECS]
    Deploy --> DeployBE[Frontend & Backend Service To AWS Cluster]
    DeployBE --> Migrate[Run DB Migrations]
```

---

### Docker Requirements

Both the frontend and backend ship as **multi-stage Docker images** using a lightweight `node:20-alpine` base. Docker must be installed and running on your deployment machine before proceeding.

#### Minimum Requirements
| Requirement | Version |
|---|---|
| Docker Desktop / Docker Engine | 24.x or newer |
| Docker Buildx | Included with Docker 24+ |
| AWS CLI | v2.x |
| PowerShell | 7.x (pwsh) or Windows PowerShell 5.1 |

#### Backend Dockerfile Summary
- **Stage 1 (deps)**: Installs `node_modules` using `npm ci` on host CPU.
- **Stage 2 (builder)**: Copies sources and runs `npm run build` to produce `/dist`.
- **Stage 3 (runner)**: Slim production image — only `dist/`, `node_modules/`, and `package.json` are copied. Runs as a non-root `nestjs` system user on **port 4000**.

#### Frontend Dockerfile Summary
- **Stage 1 (deps)**: Installs dependencies via `npm ci`.
- **Stage 2 (builder)**: Builds Next.js in `standalone` output mode (`next.config.mjs` sets `output: 'standalone'`).
- **Stage 3 (runner)**: Copies only `.next/standalone`, `.next/static`, and `/public`. Runs as non-root `nextjs` user on **port 3000**.

---

### 9.1 Build Docker Images Locally

Run these commands from your project root in PowerShell before pushing to AWS ECR.

#### Backend Image
```powershell
# Navigate to backend folder
Set-Location -Path ".\backend"

# Build the backend Docker image
docker build `
  --platform linux/amd64 `
  -t wellunacare-backend:latest `
  .

# Verify the image was created
docker images wellunacare-backend
```

#### Frontend Image
```powershell
# Navigate to frontend folder
Set-Location -Path "..\frontend"

# Build the frontend Docker image (standalone mode)
docker build `
  --platform linux/amd64 `
  -t wellunacare-frontend:latest `
  .

# Verify the image was created
docker images wellunacare-frontend
```

#### Test Locally Before Pushing
```powershell
# Run backend container for smoke test
docker run --rm -d `
  -p 4000:4000 `
  --name welluna-backend-test `
  --env-file .\backend\.env `
  wellunacare-backend:latest

# Run frontend container for smoke test
docker run --rm -d `
  -p 3000:3000 `
  --name welluna-frontend-test `
  -e NEXT_PUBLIC_API_URL=http://localhost:4000 `
  -e NEXT_PUBLIC_APP_URL=http://localhost:3000 `
  wellunacare-frontend:latest

# Check containers are healthy
docker ps

# Stop test containers
docker stop welluna-backend-test welluna-frontend-test
```

---

### 9.2 AWS ECR — Push Images to Container Registry

AWS Elastic Container Registry (ECR) hosts the production Docker images. Run these PowerShell commands to create repositories and push images.

#### Prerequisites
```powershell
# Confirm AWS CLI is installed
aws --version

# Configure your AWS credentials (only needed once)
aws configure
# Enter: AWS Access Key ID, Secret Access Key, Region (e.g. us-east-1), Output format (json)
```

#### Create ECR Repositories (One-Time Setup)
```powershell
# Set your AWS account and region variables
$AWS_ACCOUNT_ID = "123456789012"   # Replace with your AWS Account ID
$AWS_REGION     = "us-east-1"      # Replace with your preferred region

# Create backend repository
aws ecr create-repository `
  --repository-name wellunacare-backend `
  --region $AWS_REGION `
  --image-scanning-configuration scanOnPush=true

# Create frontend repository
aws ecr create-repository `
  --repository-name wellunacare-frontend `
  --region $AWS_REGION `
  --image-scanning-configuration scanOnPush=true
```

#### Authenticate Docker to ECR and Push Images
```powershell
$AWS_ACCOUNT_ID = "123456789012"   # Replace with your AWS Account ID
$AWS_REGION     = "us-east-1"
$ECR_URI        = "$AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com"

# Authenticate Docker to ECR
aws ecr get-login-password --region $AWS_REGION |
  docker login --username AWS --password-stdin $ECR_URI

# --- BACKEND ---
# Tag the backend image for ECR
docker tag wellunacare-backend:latest "$ECR_URI/wellunacare-backend:latest"

# Push backend image to ECR
docker push "$ECR_URI/wellunacare-backend:latest"

# --- FRONTEND ---
# Tag the frontend image for ECR
docker tag wellunacare-frontend:latest "$ECR_URI/wellunacare-frontend:latest"

# Push frontend image to ECR
docker push "$ECR_URI/wellunacare-frontend:latest"

# Verify images are visible in ECR
aws ecr list-images --repository-name wellunacare-backend --region $AWS_REGION
aws ecr list-images --repository-name wellunacare-frontend --region $AWS_REGION
```

---

### 9.3 AWS ECS — Deploy Backend

The backend NestJS server runs as an ECS Fargate service behind an Application Load Balancer.

#### Step 1 — Create ECS Cluster (One-Time Setup)
```powershell
$CLUSTER_NAME = "wellunacare-cluster"
$AWS_REGION   = "us-east-1"

aws ecs create-cluster `
  --cluster-name $CLUSTER_NAME `
  --capacity-providers FARGATE `
  --region $AWS_REGION
```

#### Step 2 — Create Backend Task Definition
Save this as `backend-task-definition.json` in your project root, replacing placeholder values:
```json
{
  "family": "wellunacare-backend",
  "networkMode": "awsvpc",
  "requiresCompatibilities": ["FARGATE"],
  "cpu": "512",
  "memory": "1024",
  "executionRoleArn": "arn:aws:iam::ACCOUNT_ID:role/ecsTaskExecutionRole",
  "containerDefinitions": [
    {
      "name": "wellunacare-backend",
      "image": "ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com/wellunacare-backend:latest",
      "portMappings": [{ "containerPort": 4000, "protocol": "tcp" }],
      "environment": [
        { "name": "NODE_ENV", "value": "production" },
        { "name": "PORT", "value": "4000" }
      ],
      "secrets": [
        { "name": "DATABASE_URL", "valueFrom": "arn:aws:ssm:us-east-1:ACCOUNT_ID:parameter/welluna/DATABASE_URL" },
        { "name": "JWT_PRIVATE_KEY", "valueFrom": "arn:aws:ssm:us-east-1:ACCOUNT_ID:parameter/welluna/JWT_PRIVATE_KEY" },
        { "name": "JWT_PUBLIC_KEY", "valueFrom": "arn:aws:ssm:us-east-1:ACCOUNT_ID:parameter/welluna/JWT_PUBLIC_KEY" },
        { "name": "S3_ACCESS_KEY_ID", "valueFrom": "arn:aws:ssm:us-east-1:ACCOUNT_ID:parameter/welluna/S3_ACCESS_KEY_ID" },
        { "name": "S3_SECRET_ACCESS_KEY", "valueFrom": "arn:aws:ssm:us-east-1:ACCOUNT_ID:parameter/welluna/S3_SECRET_ACCESS_KEY" },
        { "name": "SENDGRID_API_KEY", "valueFrom": "arn:aws:ssm:us-east-1:ACCOUNT_ID:parameter/welluna/SENDGRID_API_KEY" },
        { "name": "ANTHROPIC_API_KEY", "valueFrom": "arn:aws:ssm:us-east-1:ACCOUNT_ID:parameter/welluna/ANTHROPIC_API_KEY" }
      ],
      "logConfiguration": {
        "logDriver": "awslogs",
        "options": {
          "awslogs-group": "/ecs/wellunacare-backend",
          "awslogs-region": "us-east-1",
          "awslogs-stream-prefix": "ecs"
        }
      },
      "healthCheck": {
        "command": ["CMD-SHELL", "wget -qO- http://localhost:4000/health || exit 1"],
        "interval": 30,
        "timeout": 5,
        "retries": 3
      }
    }
  ]
}
```

```powershell
# Register the task definition
aws ecs register-task-definition `
  --cli-input-json file://backend-task-definition.json `
  --region $AWS_REGION
```

#### Step 3 — Store Secrets in AWS SSM Parameter Store
```powershell
$AWS_REGION = "us-east-1"

# Store each secret value securely (replace values before running)
aws ssm put-parameter --name "/welluna/DATABASE_URL"        --type SecureString --value "postgresql://USER:PASS@HOST:5432/DB" --region $AWS_REGION
aws ssm put-parameter --name "/welluna/JWT_PRIVATE_KEY"     --type SecureString --value "YOUR_BASE64_PRIVATE_KEY"            --region $AWS_REGION
aws ssm put-parameter --name "/welluna/JWT_PUBLIC_KEY"      --type SecureString --value "YOUR_BASE64_PUBLIC_KEY"             --region $AWS_REGION
aws ssm put-parameter --name "/welluna/S3_ACCESS_KEY_ID"    --type SecureString --value "YOUR_S3_KEY_ID"                     --region $AWS_REGION
aws ssm put-parameter --name "/welluna/S3_SECRET_ACCESS_KEY"--type SecureString --value "YOUR_S3_SECRET"                     --region $AWS_REGION
aws ssm put-parameter --name "/welluna/SENDGRID_API_KEY"    --type SecureString --value "SG.YOUR_SENDGRID_KEY"               --region $AWS_REGION
aws ssm put-parameter --name "/welluna/ANTHROPIC_API_KEY"   --type SecureString --value "YOUR_ANTHROPIC_KEY"                 --region $AWS_REGION
```

#### Step 4 — Create ECS Fargate Service
```powershell
$CLUSTER_NAME  = "wellunacare-cluster"
$SERVICE_NAME  = "wellunacare-backend-svc"
$SUBNET_ID     = "subnet-xxxxxxxx"   # Replace with your VPC subnet ID
$SG_ID         = "sg-xxxxxxxx"      # Replace with your security group ID
$TG_ARN        = "arn:aws:elasticloadbalancing:us-east-1:ACCOUNT_ID:targetgroup/welluna-backend/xxxx"
$AWS_REGION    = "us-east-1"

aws ecs create-service `
  --cluster $CLUSTER_NAME `
  --service-name $SERVICE_NAME `
  --task-definition wellunacare-backend `
  --desired-count 2 `
  --launch-type FARGATE `
  --platform-version LATEST `
  --network-configuration "awsvpcConfiguration={subnets=[$SUBNET_ID],securityGroups=[$SG_ID],assignPublicIp=ENABLED}" `
  --load-balancers "targetGroupArn=$TG_ARN,containerName=wellunacare-backend,containerPort=4000" `
  --health-check-grace-period-seconds 60 `
  --region $AWS_REGION
```

#### Step 5 — Force Re-deploy After New Image Push
```powershell
# Run this every time a new backend image is pushed to ECR
aws ecs update-service `
  --cluster wellunacare-cluster `
  --service wellunacare-backend-svc `
  --force-new-deployment `
  --region us-east-1

# Monitor rollout status
aws ecs wait services-stable `
  --cluster wellunacare-cluster `
  --services wellunacare-backend-svc `
  --region us-east-1

Write-Host "Backend deployment complete."
```

#### Step 6 — Run Database Migrations After Deploy
```powershell
# SSH into a running task or use ECS Exec to trigger migrations
aws ecs execute-command `
  --cluster wellunacare-cluster `
  --task TASK_ARN `
  --container wellunacare-backend `
  --interactive `
  --command "node dist/src/main.js --migrate-only"

# OR run migrations via the npm script inside a one-off ECS task:
# node scripts/run-aws-migrations.js (requires dist to be built first)
```

---

### 9.4 AWS Vercel — Deploy Frontend

The Next.js frontend is deployed to **Vercel** using the Vercel CLI from PowerShell.

#### Install Vercel CLI
```powershell
# Install Vercel CLI globally
npm install -g vercel

# Authenticate with your Vercel account
vercel login
```

#### Link Project and Configure Environment Variables
```powershell
Set-Location -Path ".\frontend"

# Link the project to Vercel (first time only)
vercel link

# Set production environment variables on Vercel
vercel env add NEXT_PUBLIC_API_URL production
# When prompted, enter: https://api.getwelluna.com (your backend URL)

vercel env add NEXT_PUBLIC_APP_URL production
# When prompted, enter: https://app.getwelluna.com

vercel env add NEXT_PUBLIC_TURNSTILE_SITE_KEY production
# When prompted, enter your Cloudflare Turnstile site key
```

#### Deploy to Production
```powershell
Set-Location -Path ".\frontend"

# Deploy to Vercel production
vercel --prod

# View deployment status and URL
vercel ls
```

#### Promote a Specific Build to Production (Rollback)
```powershell
# List all recent deployments
vercel ls

# Promote a previous deployment URL back to production alias
vercel alias set DEPLOYMENT_URL app.getwelluna.com
```

---

### 9.5 Full End-to-End Release Script (PowerShell)

Use this consolidated script for a complete backend release cycle:

```powershell
# ============================================================
# WellunaCare Full Release Script
# Run from the workspace root directory
# ============================================================

$AWS_ACCOUNT_ID = "123456789012"   # Replace with your AWS Account ID
$AWS_REGION     = "us-east-1"
$ECR_URI        = "$AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com"
$CLUSTER        = "wellunacare-cluster"
$SERVICE        = "wellunacare-backend-svc"

Write-Host "==> Step 1: Authenticate Docker to ECR..."
aws ecr get-login-password --region $AWS_REGION |
  docker login --username AWS --password-stdin $ECR_URI

Write-Host "==> Step 2: Build Backend Docker image..."
Set-Location -Path ".\backend"
docker build --platform linux/amd64 -t wellunacare-backend:latest .

Write-Host "==> Step 3: Tag and Push Backend to ECR..."
docker tag wellunacare-backend:latest "$ECR_URI/wellunacare-backend:latest"
docker push "$ECR_URI/wellunacare-backend:latest"

Write-Host "==> Step 4: Force ECS re-deployment..."
aws ecs update-service `
  --cluster $CLUSTER `
  --service $SERVICE `
  --force-new-deployment `
  --region $AWS_REGION

Write-Host "==> Step 5: Wait for ECS service to stabilize..."
aws ecs wait services-stable `
  --cluster $CLUSTER `
  --services $SERVICE `
  --region $AWS_REGION

Write-Host "==> Step 6: Deploy Frontend to Vercel..."
Set-Location -Path "..\frontend"
vercel --prod

Write-Host "==> Release complete!"
```

### Rollback Process
1. **Frontend**: Revert by promoting the previous stable deployment URL:
   ```powershell
   vercel alias set PREVIOUS_DEPLOYMENT_URL app.getwelluna.com
   ```
2. **Backend**: Force-deploy the previous ECR image tag:
   ```powershell
   # Tag a previous stable image as "rollback"
   docker tag "$ECR_URI/wellunacare-backend:v1.2.3" "$ECR_URI/wellunacare-backend:latest"
   docker push "$ECR_URI/wellunacare-backend:latest"
   aws ecs update-service --cluster wellunacare-cluster --service wellunacare-backend-svc --force-new-deployment --region us-east-1
   ```
3. **Database**: TypeORM down migrations are available but should be used carefully:
   ```powershell
   node backend/scripts/run-aws-migrations.js --revert
   ```


---

## 10. Security

WellunaCare handles sensitive medical coordination details and implements robust security measures:

### Authentication & Secrets
- **RS256 JWT Token Pairs**: Authentication uses asymmetric cryptography. The backend signs tokens with a private key (`JWT_PRIVATE_KEY`), and verifies them with a public key (`JWT_PUBLIC_KEY`). These tokens are stored on the client as secure `HTTP-Only` cookies to protect against XSS.
- **Input Validation**: Custom validation pipes run on all REST requests, stripping un-whitelisted JSON variables to prevent SQL injection.
- **Rate Limiting**: Critical endpoints (login, password reset, well wishes) are throttled via IP-based and profile-wide limit filters to prevent brute-force attacks.

### Data Protection
- **S3 Server-Side Encryption**: Files uploaded to document folders default to `AES256` encryption at rest.
- **Cloudflare Turnstile CAPTCHA**: Well Wishes public submission forms require siteverify tokens. In production, Turnstile is configured to **fail-closed** if tokens are missing, protecting the platform from spam.
- **Access Control validation**: Endpoints verify Care Circle membership before returning details like medications or vitals history.
- **Emergency Data Masking**: LunaTag™ emergency cards dynamically hide prescribing doctors, pharmacy locations, and medications based on user visibility preferences. The responder page shows an **age-only value** instead of the date of birth to protect identity details.

---

## 11. Current Features

1. **Care Circle Coordination**: Members collaborate within a circle under specified roles. Includes invitation modules, role updates, and audit logging.
2. **WebSocket Chat Feed**: A secure Socket.IO room for each profile allows circle members to chat in real-time. Pinned updates are broadcasted within 100ms.
3. **Daily Check-ins**: An atomic upsert flow lets caregivers log patient mood, appetite, sleep quality, and medication adherence.
4. **Vitals Tracker**: Dashboard graphs showing blood pressure, weight, temperature, oxygen, and blood sugar. Features weight unit normalization and critical heart-rate warnings (critical-low/critical-high).
5. **Medication Management**: Tracks active prescriptions, refill dates, and doctor names. Supports CSV imports (parsing pharmacies and refills) with pre-import edits and duplicate checks.
6. **Appointment Reminders**: Coordinates upcoming medical visits and includes a 24-hour reminder email service with retry-safe claiming logic.
7. **Document Library**: Secure S3 repository with drag-and-drop document categorization (general, insurance, legal directives, DNR, POA).
8. **Bills Ledger**: Summary dashboard categorizing outstanding totals and tracking overdue bills.
9. **Emergency LunaTag™**: A profile QR card generating public emergency pages. Users can select which medical fields are visible to responders.


---

## 12. Known Issues & Technical Debt

- **Staging Stripe Webhook Setup**: Stripe webhook secret mapping relies on environment secrets. For staging tests, local developers must tunnel webhook notifications via the Stripe CLI since local dev databases are unreachable by Stripe.
- **Dynamic Schema Checks**: The [SchemaCompatibilityService](file:///d:/projects/WellunaCare/WellunaCare/backend/src/database/schema-compatibility.service.ts) runs on bootstrap. While helpful for development, this should be migrated entirely to TypeORM migrations in production to prevent startup delays.
- **Legacy Cloudinary Assets**: Legacy cloud storage settings remain in config files but are disabled. These should be deleted to clean up unused configuration logic.

---

## 13. Major Dependencies & Services

### Key Library Dependencies
- **`@nestjs/passport` / `passport-jwt`**: Enforces RS256 token verification.
- **`speakeasy`**: Standard TOTP library for multi-factor security.
- **`typeorm` / `pg`**: Handles database modeling, transactions, and migration executions.
- **`socket.io-client` / `@nestjs/platform-socket.io`**: Manages real-time message streams.
- **`recharts`**: Renders vitals trends and daily logs.
- **`react-hook-form` / `zod`**: Handles form validation.
- **`papaparse`**: Parses CSV uploads for medication logs.

### Third-Party Services
- **AWS RDS (PostgreSQL)**: Managed database hosting.
- **AWS S3**: Secure medical document and profile image hosting.
- **SendGrid**: Transactional email services.
- **Cloudflare Turnstile**: CAPTCHA verification for public submissions.
- **Stripe**: Billing, subscription portal, and license keys.
