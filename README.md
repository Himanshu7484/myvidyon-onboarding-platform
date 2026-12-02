# MyVidyon Intelligent Onboarding Platform

A step-by-step onboarding portal that guides new students and institutions
through sign-up, document upload, and validation, with an embedded AI assistant.

## Tech Stack
- Frontend: React (Vite), React Router
- Backend: Node.js, Express.js
- Database: PostgreSQL + Prisma ORM
- Authentication: JWT (jsonwebtoken) and bcryptjs
- File upload: multer
- AI: context-aware onboarding assistant (rule-based, needs no API key; an LLM can be connected later)

## Setup (Backend)
1. Install Node.js and PostgreSQL
2. Create a database named `myvidyon`
3. Open a terminal and run:
   ```bash
   cd server
   npm install
   ```
4. Copy `.env.example` to `.env`, then put your PostgreSQL password and a long random `JWT_SECRET` in it
5. Create the tables:
   ```bash
   npx prisma migrate dev
   ```
6. Start the server:
   ```bash
   npm run dev
   ```
7. Open http://localhost:5001/api/health

The folder `server/uploads` is created automatically the first time the server starts.
It holds the uploaded documents and is ignored by Git, so uploaded files are never pushed to GitHub.

## Setup (Frontend)
1. In a second terminal tab, run:
   ```bash
   cd client
   npm install
   npm run dev
   ```
2. Open http://localhost:5173
3. The backend must be running on port 5001 at the same time

## Onboarding Steps

Each account type has its own list of steps. The steps are defined in
`server/src/config/onboardingSteps.js`, and each user's progress is saved
in the `OnboardingStep` table.

| Student | Institution |
|---|---|
| 1. Personal details | 1. Institution details |
| 2. Academic details | 2. Contact person |
| 3. Upload documents | 3. Upload documents |
| 4. Review and submit | 4. Review and submit |

Rules:
- Steps must be completed in order.
- A completed step cannot be reopened.
- The step **Upload documents** can only be completed after all required documents are uploaded.
- When all steps are completed, the user's onboarding status becomes `SUBMITTED`, and no further changes are allowed.
- The onboarding status moves from `NOT_STARTED` to `IN_PROGRESS` after the first step is saved.

## Document Upload

Users upload the documents needed for verification in the **Upload documents** step.
The uploaded files are saved in `server/uploads`, and their details are saved in the `Document` table.

### Required documents

The required documents are defined in `server/src/config/documentTypes.js`.

| Account type | Document key | Document |
|---|---|---|
| Student | `marksheet` | Previous marksheet |
| Student | `id-proof` | ID proof |
| Institution | `registration-certificate` | Registration certificate |
| Institution | `authorization-letter` | Authorization letter |

### Upload rules
- Allowed file types: PDF, JPG and PNG.
- Maximum file size: 5 MB.
- One file per request, sent in a form field named `file`, together with a text field named `type` (the document key).
- Every file is saved under a random name, so files cannot overwrite each other. The original file name is stored in the database only for display, and the server file name is never sent to the browser.
- Uploading the same document type again **replaces** the earlier file, and the old file is deleted from the disk.
- A document can be **deleted**, which removes both the database row and the file.
- Users can only see and delete their own documents.
- Documents cannot be changed after the **Upload documents** step is completed, or after the application is submitted.
- Every new document is checked by the server (see Document Validation below) and saved as `VERIFIED` or `REJECTED`, with a reason.

## Document Validation

After each upload, the server opens the saved file and runs these checks in order. The first check that fails rejects the document, and the reason is saved in `Document.validationNotes`.

| Check | Rejected when |
|---|---|
| File size | The file is smaller than 1 KB |
| Real file type | The first bytes (the signature) are not a real PDF, JPG or PNG |
| Type match | The real type is different from the type that was sent |
| Complete file | A PDF has no `%%EOF`, a PNG has no `IEND`, or a JPG has no end marker |
| Image size | An image is smaller than 200 x 200 pixels |

A rejected file is kept, so the user can read the reason, then replace or delete it. The "Upload documents" step can only be completed when **all** required documents are `VERIFIED`. The validator is `server/src/utils/documentValidator.js`.

Documents uploaded before Phase 6 stay `PENDING` and must be uploaded again.

## Frontend Pages

| Address | Login needed | What it shows |
|---|---|---|
| `/` | No | Home page with links |
| `/register` | No | Sign-up form (student or institution) |
| `/login` | No | Login form, then goes to the dashboard |
| `/dashboard` | Yes | The user's details, onboarding status and a button to the steps |
| `/onboarding` | Yes | Step-by-step onboarding with a progress bar and the document upload section |

The login token is saved in the browser, and protected pages redirect to `/login` if there is no valid token.

The upload section is the React component `client/src/components/DocumentUpload.jsx`. It checks the file type and size in the browser first,
shows the status of each required document, and lets the user replace or delete a file until the step is completed.

## API Endpoints

| Method | Address | Login needed | What it does |
|---|---|---|---|
| GET | `/api/health` | No | Checks the server and database |
| POST | `/api/auth/register` | No | Creates a new user (STUDENT or INSTITUTION) |
| POST | `/api/auth/login` | No | Returns a JWT token |
| GET | `/api/auth/me` | Yes | Returns the logged-in user |
| GET | `/api/onboarding` | Yes | Returns the user's steps, progress and status |
| PUT | `/api/onboarding/steps/:stepKey` | Yes | Updates one step (`IN_PROGRESS` or `COMPLETED`) |
| GET | `/api/documents` | Yes | Returns the required documents and which are uploaded |
| POST | `/api/documents` | Yes | Uploads or replaces a document (form-data: `type` and `file`) |
| DELETE | `/api/documents/:id` | Yes | Deletes one of the user's documents |
| POST | `/api/assistant/chat` | Yes | Sends a message to the assistant and returns a reply and suggested questions |

For protected routes, send the header `Authorization: Bearer <token>`.

Example sign-up body:
```json
{
  "name": "Test Student",
  "email": "student1@example.com",
  "password": "Test@12345",
  "role": "STUDENT"
}
```

Example step update (`PUT /api/onboarding/steps/personal-details`):
```json
{
  "status": "COMPLETED"
}
```

Example document upload (`POST /api/documents`, body type **form-data**):

| Key | Type | Value |
|---|---|---|
| `type` | Text | `marksheet` |
| `file` | File | a PNG, JPG or PDF file |

Possible errors for a step update: `400` (invalid status, a previous step is not completed, the step is already completed, required documents are not all uploaded and verified, or onboarding is already submitted), `401` (not logged in) and `404` (step not found).

Possible errors for documents:
- `400`: no file chosen, invalid document type, file type not allowed, file larger than 5 MB, file not sent in the field `file`, invalid document id, or documents are locked (the upload step is completed or onboarding is submitted)
- `401`: not logged in
- `404`: document not found

## AI Assistant

An **Ask assistant** button appears on every page that needs a login. The assistant answers questions about the user's own onboarding, using real data from the database: the current step, the required documents and the validation result of each file.

- Endpoint: `POST /api/assistant/chat` with the body `{ "message": "What should I do next?" }`. It returns `{ "reply": "...", "suggestions": [...] }`.
- The server builds the context (role, steps, documents) for the logged-in user only. The browser sends just the message.
- Topics it understands: next step, required documents, rejected documents, file rules, replace or delete, verification and submit.
- It is rule-based, so it needs no API key. All the logic is in `server/src/services/assistant.service.js`. An AI service can be connected later by changing only the `generateReply` function.
- Errors: `400` (empty message, or more than 500 characters), `401` (not logged in).

## Project Status
- [x] Phase 1: Backend foundation (Express server, PostgreSQL, Prisma schema)
- [x] Phase 2: Authentication (register, login, protected route)
- [x] Phase 3: Frontend (register, login, protected dashboard)
- [x] Phase 4: Onboarding steps (progress saved in the database)
- [x] Phase 5: Document upload (upload, replace, delete, locks, upload section in the onboarding page)
- [x] Phase 6: Document validation (real file content check, VERIFIED or REJECTED with a reason)
- [x] Phase 7: AI assistant (rule-based assistant chat that uses the user's onboarding data)