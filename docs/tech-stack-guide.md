# REC Student Wellness App — Technology Stack & Implementation Guide

> Source: `REC_Student_Wellness_App_Tech_Stack_Guide.pdf` (text extracted).

REC STUDENT WELLNESS APP
        Technology Stack & Implementation
                      Guide
      A practical technical reference for the Android/iOS app, web administration portal, backend,
                               database, audio processing and AI workflow.




Recommended approach: TypeScript-based modular monolith, PostgreSQL, private object storage, background
workers and human-reviewed AI outputs.




  Prepared as an implementation guide for the proposed Rajalakshmi Engineering College Student
                                          Wellness App.




REC Student Wellness App | Technology Stack Guide                                                    Page 1
1. Executive recommendation
Build one mobile application for students, mentors and counsellors, plus a browser-based administration portal. Both
clients communicate with one secure backend API. Use a modular monolith initially: it keeps development and deployment
manageable for a solo developer while preserving clear module boundaries for future growth.

  Layer                    Recommended technology                            Purpose in this project

  Mobile app               React Native + Expo + TypeScript                  One codebase for Android and iOS; student, mentor and counsellor
                                                                             screens.

  Mobile navigation        Expo Router                                       File-based navigation between role-based app screens.

  Admin web                Next.js + TypeScript                              Browser dashboards for HODs and Super Admins.

  Web UI                   Tailwind CSS + shadcn/ui                          Consistent, accessible dashboard components.

  Backend API              NestJS + Node.js + TypeScript                     Business rules, workflows, permissions and integrations.

  API style                REST + Swagger / OpenAPI                          Predictable client/server communication and API documentation.

  Database                 PostgreSQL + Prisma ORM                           Structured records, relationships, transactions and reporting.

  Authentication           JWT access + refresh tokens                       Secure sign-in and session renewal.

  Background work          Redis + BullMQ                                    Audio transcription, AI summaries, retries and scheduled tasks.

  File storage             Private Amazon S3 bucket                          Temporary audio files and any approved private documents.

  Push notifications       Firebase Cloud Messaging (FCM)                    Meeting reminders and workflow notifications.

  Hosting                  AWS (e.g. ECS Fargate, RDS, ElastiCache,          Managed application, database, queue and file infrastructure.
                           S3)

This is a recommended engineering design, not a technology requirement stated in the college proposal. Confirm
institutional procurement, privacy, hosting and AI-provider policies before production.


2. Client applications
2.1 Mobile application — React Native + Expo
What it does: Delivers the app used by students, faculty mentors and counsellors. React Native renders native mobile
interfaces; Expo provides development and device capabilities without maintaining separate Android and iOS codebases
for the initial release.

  Technology                             Role / where it is used

  React Native                           Builds screens, lists, forms, buttons, dashboards and mobile interactions.

  Expo + Expo Router                     Build tooling and file-based navigation. Example: app/student/meetings.tsx maps to a student meetings
                                         route.

  TypeScript                             Adds types to application data and functions, reducing avoidable runtime mistakes.

  React Native Paper                     Ready-made mobile UI components such as cards, dialogs, menus and inputs.

  TanStack Query                         Fetches API data, caches it and refreshes screens after updates.

  React Hook Form + Zod                  Manages form state and validates fields before API submission.

  Expo Audio                             Records mentor voice notes and manages audio permissions/playback as required.

  Expo Notifications                     Receives and displays push notifications, subject to platform permissions.

  Expo SecureStore                       Stores sensitive local session tokens using platform secure storage.




REC Student Wellness App | Technology Stack Guide                                                                                             Page 2
Example mobile screens: login; student home; weekly meeting schedule; meeting attendance; session summary;
acknowledgement; mentor mentee list; recording/review screen; counsellor case list; profile and notification settings.

2.2 Web administration portal — Next.js
Use Next.js with TypeScript for HOD and Super Admin dashboards. The web portal is suited to data-heavy tables, filters,
allocation screens, reports and audit views. The backend—not the browser UI—must enforce every permission.

  Technology                           Role / where it is used

  Next.js                              Web application framework for admin dashboards and protected pages.

  Tailwind CSS                         Utility-first styling system for layout, spacing, typography and responsive design.

  shadcn/ui                            Reusable accessible components such as tables, dialogs, dropdowns and forms.

  TanStack Query                       API data fetching, caching and invalidation.

  React Hook Form + Zod                Admin forms for user management, mentor allocation and scheduling.

  Recharts                             Charts for attendance, meeting completion and high-level trends.




REC Student Wellness App | Technology Stack Guide                                                                            Page 3
    3. Backend and API
    3.1 NestJS + Node.js + TypeScript
    NestJS is the central application server. It receives requests from mobile and web clients, checks identity and permissions,
    applies the college's workflow rules, reads/writes the database and starts background jobs. Keep it as a modular monolith
    at first: one deployable backend, separated internally into business modules.

     Backend module                     Responsibilities

     Auth & Users                       Login, token renewal, user accounts and account status.

     Roles & Permissions                Super Admin, HOD, Faculty Mentor, Counsellor and Student access rules.

     Departments & Allocations          Department structure, sections and mentor–mentee assignments.

     Meetings & Attendance              Weekly schedules, meeting status, attendance and rescheduling.

     Sessions & Summaries               Session notes, approved summaries and student acknowledgement.

     Audio & Transcription              Secure upload references, processing state and transcription requests.

     Escalations                        Disagreement thresholds, escalation records and assigned reviewers.

     Counselling & Grievances           Restricted case routing and follow-up workflows.

     Notifications                      Push/email event creation and delivery status.

     Audit Logs                         Records of sensitive access and important changes.


    3.2 REST API + Swagger / OpenAPI
    The API is the contract between the mobile app, web portal and backend. Use REST endpoints grouped by feature.
    Swagger/OpenAPI documents request fields, response formats and authentication requirements, making the API easier to
    test and maintain.
     Example endpoint groups (illustrative):
     POST   /auth/login
     POST   /auth/refresh
     GET    /students/me
     GET    /meetings/my
     POST   /meetings/{meetingId}/attendance
     POST   /sessions/{sessionId}/audio-upload
     POST   /sessions/{sessionId}/submit-summary
     POST   /sessions/{sessionId}/acknowledgement
     GET    /admin/departments/{departmentId}/overview


    3.3 Validation and authorization
●     NestJS Guards: verify the signed-in user and enforce role/permission checks on the server.
●     RBAC: define role-based permissions, then add resource-level checks (for example, a mentor can access only
      assigned mentees).
●     Zod / DTO validation: reject malformed or incomplete input before it reaches business logic.
●     Never rely on hiding a button or route: a user can call an API directly, so every sensitive endpoint needs server-side
      authorization.


    4. Database and data access
    PostgreSQL is the primary relational database. It is a strong fit for linked records such as students, departments, mentor
    allocations, meetings, attendance, session summaries, acknowledgements and escalation history. Prisma is the
    TypeScript ORM used by NestJS to query the database and manage schema migrations.

     Data area                     Example records / entities

     Identity                      User, Role, Permission, StudentProfile, FacultyProfile




REC Student Wellness App | Technology Stack Guide                                                                         Page 4
     Data area                     Example records / entities

     Organisation                  Department, Section, AcademicYear, MentorAllocation

     Meetings                      Meeting, MeetingSchedule, Attendance, RescheduleRequest

     Session records               Session, SessionSummary, Acknowledgement, MentorRemark

     AI processing                 AudioAsset metadata, TranscriptionJob, Transcript, SummaryDraft

     Student support               Escalation, CounsellingReferral, Grievance, FollowUp

     Operations                    Notification, AuditLog, ConsentRecord

    Important: store audio files in private object storage, not as large binary fields in PostgreSQL. Keep metadata,
    status and a protected storage key/reference in the database. Apply retention and deletion rules approved by the
    college.


    5. Voice recording, transcription and AI summary
    Recommended workflow
     Mentor mobile app
         |
         | 1. Record voice note (Expo Audio)
         v
     NestJS API ---- creates processing job ----> Redis / BullMQ
         |                                           |
         | 2. Upload to private S3                   v
         |                                   Background worker
         |                                           |
         |                              3. Speech-to-text provider
         |                                           |
         |                              4. Transcript returned
         |                                           |
         |                              5. AI summary draft created
         |                                           |
         <------------- draft/status --------------+
         |
         | 6. Mentor reviews and approves
         v
     PostgreSQL: approved transcript/summary + audit metadata
         |
         | 7. Student views and acknowledges
         v
     Student mobile app


    5.1 Recording and file storage
●     Expo Audio: records the voice note on the mentor's device after checking microphone permission and displaying the
      required consent notice.
●     Amazon S3 private bucket: stores the audio temporarily with encryption, restricted access and short-lived signed
      upload/download URLs where appropriate.
●     Do not make audio public: disable public bucket access and restrict access to the backend/worker roles.
●     Retention: delete the recording after successful processing and mentor approval if the college policy allows; retain
      temporarily for retry/review only for the approved period.

    5.2 Speech-to-text provider
    Pilot OpenAI gpt-transcribe as one candidate, but do not select a provider based only on marketing claims. Compare it
    with Google Cloud Speech-to-Text and Azure AI Speech using REC sample recordings. Test Tamil, English, Tamil-English
    code-switching, local names, course terminology, different accents, speaking speeds and realistic room noise.

    Evaluation method
●     Collect 30–50 representative sample recordings with appropriate consent and institutional approval.
●     Create human-verified reference transcripts for each sample.



REC Student Wellness App | Technology Stack Guide                                                                            Page 5
●     Measure word error rate, names/numbers accuracy, preservation of meaning and mentor correction time.
●     Ask mentors to rate whether the transcript is safe and practical to review.
●     Choose the provider based on measured performance, privacy terms, data-processing location, cost and operational
      reliability.

    5.3 AI summary generation
    Use a text-generation API to turn the approved transcript into a structured draft—for example: discussion topics, student
    concerns expressed, agreed actions and follow-up date. The mentor must review and approve the draft before it becomes
    the official session summary.

    Safety boundary: AI must not diagnose a student, assign a mental-health condition, decide counselling eligibility
    or independently determine risk. Urgent risk must follow the college's direct emergency process; an app
    notification or AI output must never replace human action.




REC Student Wellness App | Technology Stack Guide                                                                       Page 6
    6. Background jobs, notifications and infrastructure
     Technology                     Purpose                                        REC app examples

     Redis                          Fast in-memory data store used by the job      Queue coordination and short-lived job state.
                                    queue.

     BullMQ                         Background job processing for Node.js.         Transcription, summary generation, notification retries and
                                                                                   scheduled jobs.

     Firebase Cloud Messaging       Push delivery to Android/iOS devices.          Meeting reminders, summary-ready alerts and
                                                                                   acknowledgement reminders.

     Amazon SES (optional)          Transactional email service.                   Admin alerts or email fallback if the college requires it.

     AWS ECS Fargate                Runs containerized backend and worker          Deploy API and background worker without managing servers.
                                    services.

     Amazon RDS for PostgreSQL      Managed relational database.                   Production application records.

     Amazon ElastiCache for Redis   Managed Redis service.                         BullMQ queue infrastructure.

     Amazon S3                      Object storage.                                Private temporary voice-note storage.

     Amazon ECR                     Container image registry.                      Stores versioned Docker images for deployment.

     AWS Secrets Manager            Secure secret storage.                         Database credentials, API keys and signing secrets.

     AWS CloudWatch                 Logs, metrics and alerts.                      API errors, worker failures and infrastructure monitoring.


    AWS Mumbai (ap-south-1) may be considered for hosting because the institution is in India, but verify service availability,
    backup locations, subprocessors and each AI provider's data-processing location and terms before choosing the
    deployment region.


    7. Security, privacy and governance
●     Transport security: HTTPS/TLS for all app-to-server and service-to-service traffic.
●     Encryption at rest: enable encryption for database storage, backups and S3 objects.
●     Least privilege: separate permissions for students, mentors, HODs, counsellors and Super Admins; restrict access to
      only the records required for each role.
●     Audit trail: record sensitive reads and changes, including who accessed or modified a counselling/escalation record
      and when.
●     Consent: obtain clear consent and institutional approval for recording and AI processing; explain purpose, access,
      retention and deletion.
●     Retention: define approved retention periods for audio, transcripts, summaries, counselling records and audit logs.
●     Backups and recovery: configure encrypted backups and periodically test restoration.
●     Human review: mentor reviews AI transcription and summary before publication; authorised staff handle escalation and
      urgent support.


    8. Developer tools and delivery
     Tool                                How it helps

     Git + GitHub                        Source control, code review and issue tracking.

     pnpm workspaces + Turborepo         Organises mobile, web, backend and shared TypeScript packages in one monorepo.

     Docker                              Packages backend and worker so development and deployment environments are consistent.




REC Student Wellness App | Technology Stack Guide                                                                                               Page 7
  Tool                                 How it helps

  GitHub Actions                       Runs automated checks, tests and deployment workflows.

  Sentry                               Captures application errors and crash reports.

  AWS CloudWatch                       Central infrastructure logs, metrics and alarms.

  Postman or Bruno                     Manually tests API endpoints during development.


Suggested monorepo layout
  rec-wellness/
    apps/
      mobile/       # React Native + Expo
      admin-web/    # Next.js
      api/          # NestJS REST API
      worker/       # BullMQ background jobs
    packages/
      shared-types/ # Shared TypeScript types
      validation/   # Shared Zod schemas
      config/       # Shared lint/TypeScript config
    infrastructure/
      docker/
      aws/
    docs/
    package.json
    pnpm-workspace.yaml
    turbo.json



9. High-level architecture
                    STUDENT / MENTOR / COUNSELLOR
                              |
                       React Native + Expo
                              |
                              | HTTPS / REST
                              v
  HOD / SUPER ADMIN --> Next.js Admin Portal
                              |
                              v
                       NestJS API Server
         +-------------------+----------------------+
         |                    |                        |
     Auth & RBAC         Core workflows            Audit logs
         |           (meetings, attendance,            |
         |            summaries, escalation)           |
         +-------------------+----------------------+
                              |
                    Prisma ORM / SQL
                              |
                        PostgreSQL
                              |
           +------------------+-------------------+
           |                                         |
    Private Amazon S3                      Redis + BullMQ
    (temporary audio)                            |
                                                   v
                                         Background Worker
                                                   |
                                     Speech-to-text provider
                                                   |
                                         AI summary API
                                                   |
                                     Mentor review in mobile app

                       Firebase Cloud Messaging
                          (push notifications)



10. Recommended build order




REC Student Wellness App | Technology Stack Guide                                               Page 8
     Phase                 Build                                                           Do not move on until…

     1. Foundation         Repository, environments, database, API skeleton,               All apps run locally; CI checks pass.
                           mobile/web shells.

     2. Identity & roles   Login, refresh tokens, user profiles, RBAC and department       Each role sees only authorised data.
                           structure.

     3. Core mentoring     Mentor allocations, weekly schedules, attendance, session       End-to-end meeting flow works without AI.
                           records and student dashboard.

     4. Voice & AI         Audio upload, private storage, queue, transcription, summary    Pilot accuracy and privacy review are accepted.
                           draft and mentor approval.

     5. Acknowledgement    Student response, disagreement thresholds,                      College confirms exact rules and test cases pass.
     & escalation          counselling/grievance routing.

     6. Production         Notifications, audit, backups, monitoring, security tests and   Institutional sign-off and operational runbooks are
     readiness             deployment.                                                     complete.



    11. Decisions to confirm with the college
●     Mentor capacity: proposal contains both 20–25 and 25–30 mentees per mentor; obtain one approved rule.
●     Disagreement escalation: define whether the 3-consecutive and 6-total thresholds count per student, per mentor, per
      semester or across all sessions, and how resets work.
●     Counselling access: define which staff can view sensitive case details and what HOD/Super Admins can see.
●     Recording consent: decide how consent is captured, whether a student can decline, and the alternative process.
●     Retention/deletion: approve audio, transcript, summary, counselling and audit-log retention periods.
●     AI provider: approve provider, data-processing terms, hosting/processing region, cost and sample-test results.
●     Emergency workflow: document named responsible roles, direct contact methods, escalation timing and out-of-hours
      arrangements.


    12. Final recommendation
    For the first production release, use React Native + Expo for mobile, Next.js for the admin portal, NestJS for the API,
    PostgreSQL + Prisma for data, Redis + BullMQ for background processing, private S3 for temporary audio, FCM for push
    notifications and a carefully evaluated speech-to-text/summary provider. Keep AI outputs as drafts until a human mentor
    approves them. Start with a modular monolith and add complexity only when actual scale or operational needs justify it.

    This guide is a technical recommendation for implementation. Final architecture, vendors, data residency,
    retention and student-safety procedures require approval from the college's authorised stakeholders.




REC Student Wellness App | Technology Stack Guide                                                                                         Page 9
