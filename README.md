# RentNaija — Backend API

RentNaija is a property-rental marketplace backend for seekers, landlords, agents and administrators. This repository contains the Node.js/Express API; the frontend is developed separately.

## Technology Stack

- Node.js and Express.js
- PostgreSQL with Knex.js for queries and migrations
- JWT authentication and role-based access control
- bcrypt password hashing
- Joi request validation
- Cloudinary for property images and verification documents
- Multer for uploads
- Helmet, CORS, Morgan and express-rate-limit
- Jest and Supertest for automated testing
- Render deployment; GitHub Actions CI

## Team and Backend Execution Plan

This is a two-person project involving **Moses Balogun** and **Nuella John**. The agreed module allocation is:

### Moses Balogun — Backend foundation and marketplace modules

1. **Project setup and database:** Express setup, configuration, PostgreSQL/Knex connection, migrations, seeds, shared middleware and application integration.
2. **Properties:** property creation, retrieval, updating, status management, search, filters, pagination, ownership and authorised-agent access.
3. **Media:** property image upload/deletion, Cloudinary integration, image metadata storage and retrieval.
4. **Accommodation requests:** seeker request creation and management, retrieval, browsing and filtering for approved landlords/agents.
5. **Enquiries:** property enquiries, inspection/contact workflows, retrieval and responses, including enforcement of user-block restrictions.
6. **Reports:** suspicious or misleading listing reports, report storage, reporter history and integration with admin review.

### Nuella John — Authentication, authorization and user account modules

1. **Authentication:** registration, login, password hashing/verification and JWT generation.
2. **Authorization:** role-based access control, protected routes and permission rules for seeker, landlord, agent and admin roles.
3. **User profiles:** profile retrieval, information management and updates.
4. **Verification submissions:** lister verification document submission and related account workflows.

### Shared responsibility — Administration and integration

- Moses leads integration of admin functionality with property reports, listing moderation and marketplace modules.
- Nuella supports administrator authentication, authorization and protected admin actions.
- Both developers coordinate API contracts, cross-module integration, testing and defect resolution.

This records the agreed task allocation; it does not imply that every individual task has been separately signed off by both developers.

## Agreed Development Workflow

1. Review the user story, acceptance criteria and existing implementation.
2. Identify the affected files and modules.
3. Implement the change within the existing project structure.
4. Add or update automated tests.
5. Run tests and resolve failures before moving to dependent work.
6. Integrate with the other developer's modules where needed.
7. Deploy when appropriate and verify the deployment.
8. Document API behaviour, test outcomes and remaining frontend work.

**One change is verified before the next dependent change begins.** Integrate features into existing folders/files; avoid disconnected duplicate modules.

## Architecture

The project uses an MVC-style layered structure:

```
Client / Frontend
       |
     Routes
       |
  Middleware
       |
  Controllers
       |
   Services
       |
   Knex.js
       |
  PostgreSQL
```

Routes define endpoints; middleware handles authentication, authorization, validation and uploads; controllers handle HTTP requests/responses; services contain business rules and database operations; Knex migrations define schema and constraints.

A separate `models/` folder is not required. Database tables and constraints are managed through migrations, while Knex queries and business logic live in services.

## Project Structure

```
.
├── src/
│   ├── config/             # Database, environment, Cloudinary
│   ├── database/
│   │   ├── migrations/     # Schema changes
│   │   └── seeds/          # Seed data
│   ├── controllers/        # HTTP handlers
│   ├── middleware/         # Auth, roles, validation, uploads, errors
│   ├── routes/             # API routes
│   ├── services/           # Business logic and database operations
│   ├── utils/              # Shared helpers
│   └── validators/         # Joi schemas
├── scripts/
├── tests/
├── .github/workflows/
├── server.js
├── knexfile.js
├── package.json
└── README.md
```

## Main Backend Modules

| Module | Responsibility |
|---|---|
| Auth | Registration, login and JWT |
| Users | Profiles, verification and user blocking |
| Properties | Listing lifecycle, search, filters and status |
| Media | Property image upload, storage and deletion |
| Seeker requests | Accommodation requests and lister browsing |
| Enquiries | Seeker-to-lister enquiries and responses |
| Reports | Suspicious-listing reports |
| Admin | Verification, report review and moderation |

## Local Setup

### Requirements
- Node.js and npm
- PostgreSQL
- Cloudinary account for image/document uploads

### Installation

```bash
git clone https://github.com/OFFICIALBAM0430/Capstone_RentNaija.git
cd Capstone_RentNaija
npm install
```

Create a local `.env` file with the variables required by the configuration in `src/config/environment.js`, database configuration and Cloudinary configuration. Use your own credentials and never commit secrets.

Run migrations and start the server:

```bash
npm run migrate
npm run dev
```

Production start command:

```bash
npm start
```

## Available Scripts

| Command | Purpose |
|---|---|
| `npm install` | Install dependencies |
| `npm run dev` | Start development server with Nodemon |
| `npm start` | Start application |
| `npm run migrate` | Apply Knex migrations |
| `npm run migrate:rollback` | Roll back latest migration batch |
| `npm test` | Run Jest tests |
| `npm run lint` | Run ESLint |
| `npm run format` | Format files with Prettier |
| `npm run admin:create` | Run admin creation script |

## API Documentation

The detailed endpoint reference, request validation rules, access requirements and frontend integration notes are maintained in [docs/API.md](docs/API.md).

## API

API base path: `/api/v1`

Health check: `GET /api/health`

Protected endpoints require a JWT bearer token:

```
Authorization: Bearer <token>
```

Public listing endpoints are accessible without authentication where configured. Route definitions and validators determine the exact request contracts and role permissions.

## Development Progress

- **US-014 — Post accommodation request:** implemented; production API flow tested.
- **US-015 — Browse seeker requests:** implemented with approved-lister access and filters; production browse API tested.
- **US-016 — Report suspicious or misleading listing:** backend implementation and automated service tests completed.
- **US-017 — Admin review and moderation:** admin report review and linked listing detail retrieval implemented and tested.
- **User blocking:** block/list/unblock functionality implemented; enquiry creation and responses enforce mutual block restrictions.
- **US-019 — Listing freshness:** public property results include status, `created_at` and `updated_at`.
- **US-020 — Duplicate-photo similarity experiment:** deferred. It requires authorised sample images and a measured prototype; similarity must never be treated as proof of fraud.

The latest recorded automated backend test run passed and the latest recorded Render deployment was live. Not every feature has had a full authenticated production API test.

## Deployment

- **Render service:** https://capstone-rentnaija.onrender.com
- **Health endpoint:** https://capstone-rentnaija.onrender.com/api/health

Render is configured to install dependencies, run database migrations and start the Node.js application. GitHub Actions runs the backend test suite.

## Frontend Integration and Remaining Work

Backend implementation does not by itself mean the full MVP is complete. Remaining work includes:

- Connect frontend screens to the API contracts.
- Test seeker, landlord, agent and administrator journeys end to end.
- Verify role permissions, ownership rules and privacy restrictions in the integrated application.
- Confirm admin dashboard workflows for verification, reports and moderation.
- Resolve integration defects and complete user acceptance testing.
- Finalise API and release documentation.

The immediate focus is frontend integration and end-to-end verification. Optional experiments must not delay core MVP delivery.

## Security Notes

- Keep `.env` and credentials out of version control.
- Never expose JWT, database or Cloudinary secrets in frontend code or public documentation.
- Enforce roles, ownership and approval checks on the backend; frontend visibility is not authorization.
- Treat user reports and any future AI/ML similarity signals as inputs for human review, not automatic proof of wrongdoing.
