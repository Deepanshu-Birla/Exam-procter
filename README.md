# ExamProctor — Online Examination and Proctoring System

> **Project documentation and report-generation reference**  
> This README describes the implementation found in the supplied project source. It distinguishes implemented functionality from features that are not present in the current code, so it can be used as a reliable source while preparing an academic project report.

## 1. Project Overview

**ExamProctor** is a web-based online examination system with browser-based proctoring features. It provides separate interfaces for teachers and students. Teachers can create and manage examinations, add questions, review submissions, inspect recorded video segments, and adjust marks. Students can view available examinations, attempt an examination in a monitored exam room, and view their submissions.

During an examination, the frontend requests camera and microphone access, enters fullscreen mode, records video in sequential WebM segments, monitors certain browser and environment events, and sends examination answers and proctoring counters to the backend. The backend stores examination data, submissions, user accounts, and video-segment metadata in MySQL. In the current implementation, video files themselves are stored on the backend machine's local disk.

## 2. Problem Statement

Traditional online examinations can make it difficult for an instructor to supervise candidates remotely and review events that occur during an examination. A basic online quiz application may store answers and marks but provide limited evidence about the examination session.

The project addresses this problem by combining online assessment management with browser-based monitoring. It records a video session, tracks selected events such as tab changes and fullscreen exits, monitors microphone sound levels, detects the presence of people in the camera frame using an object-detection model, and stores event counters with the student's submission for later review.

## 3. Objectives

- Provide a centralized web platform for conducting online examinations.
- Provide separate teacher and student roles.
- Allow teachers to create, edit, and delete examinations.
- Support multiple-choice and subjective question types in the exam authoring interface/data model.
- Allow students to attempt an examination with a countdown timer.
- Request camera and microphone permissions before starting the monitored exam.
- Record the examination session in WebM video segments.
- Monitor tab visibility, fullscreen state, camera interruptions, microphone sound level, and people detected in the camera frame.
- Store answers, marks, submission status, and proctoring-event counters.
- Allow teachers to review submissions and recorded video segments.

## 4. User Roles

### 4.1 Teacher

A teacher can:
- Register and log in using an account with the `TEACHER` role.
- Open the teacher dashboard.
- Create an examination with a title, description, duration, and questions.
- Add MCQ or subjective questions in the question editor.
- Edit or delete an examination.
- View submissions for an examination.
- Open a student's review view and retrieve that student's recorded video-chunk metadata.
- Play available video segments through the video-stream endpoint.
- Update a submission's score manually.

### 4.2 Student

A student can:
- Register and log in using an account with the `STUDENT` role.
- Open the student dashboard.
- View available examinations and previous submissions.
- Open an examination that has not already been attempted by that student.
- Grant camera and microphone permissions before entering the exam room.
- Attempt questions and submit answers.
- View the remaining examination time and proctoring warnings/counters during the session.
- Have the examination submitted when the timer expires or when configured violation thresholds are reached.

## 5. Main Functional Modules

### 5.1 Authentication and Account Management

The authentication module supports registration, login, forgot-password, and reset-password endpoints.

- Email addresses are trimmed and converted to lowercase before account lookup/creation.
- Duplicate email registration is rejected.
- Passwords are encoded using Spring Security's BCrypt password encoder.
- Successful registration/login returns a JWT and basic user information.
- The frontend stores the JWT in browser `localStorage` and attaches it to API requests as a Bearer token.
- Forgot-password generates a six-digit OTP with a 15-minute expiry.
- Reset-password checks the OTP and expiry before changing the password.

**Current implementation note:** The password-reset OTP is printed to the backend console and is also returned in the API response for demonstration. No email/SMS OTP delivery service is configured in the supplied source. This should be described as a demo implementation, not as production email verification.

### 5.2 Teacher Examination Management

The teacher dashboard supports creating, editing, listing, and deleting examinations. Each examination stores a title, description, duration in minutes, creator/teacher reference, and a list of questions.

Question fields include:
- Question type (`MCQ` or `SUBJECTIVE`)
- Question text
- Options A, B, C, and D
- Correct option (used for MCQ evaluation)

The current UI initializes an MCQ question by default and allows the teacher to add questions of the supported types.

### 5.3 Student Examination Interface

The student dashboard retrieves available examinations and the student's previous submissions. The exam room loads the selected exam and initializes the countdown timer from `durationMinutes`.

The backend prevents a student from attempting the same exam again if a submission already exists for that student and exam. Correct-option values are removed from the exam response sent to students so the answer key is not exposed through that endpoint.

### 5.4 Browser-Based Proctoring

The exam room implements the following monitoring functions:

**Camera and microphone permission:** The browser's `getUserMedia` API requests video and audio streams. The exam cannot enter its monitored state until initialization succeeds.

**Fullscreen monitoring:** The application requests fullscreen mode when proctoring starts. A fullscreen exit is counted as a violation.

**Tab/window visibility monitoring:** The Page Visibility API is used to detect when the document becomes hidden. The first detected event displays a warning; a second event triggers submission with the status `TERMINATED_CHEATING`.

**Camera interruption monitoring:** The video track's `onended` and `onmute` events are used to record a camera interruption and display a warning.

**Microphone sound-level monitoring:** The Web Audio API's analyser reads frequency data and calculates an average level. When the configured threshold is exceeded, an audio-violation counter is incremented, subject to a cooldown interval. This is a sound-level heuristic; it does not identify or transcribe speech.

**AI-assisted person detection:** TensorFlow.js and the COCO-SSD model are loaded in the browser. The model periodically analyzes the camera frame and counts detections classified as `person` above the configured confidence threshold. Repeated detections of two or more people can terminate the examination. A frame with no detected person displays a warning.

**Important accuracy note:** COCO-SSD person detection is not facial recognition, identity verification, gaze tracking, or proof of cheating. Detection can be affected by lighting, camera quality, framing, and model errors. The system records heuristic events for instructor review; an event should not automatically be treated as definitive evidence of misconduct.

### 5.5 Video Recording and Storage

- The browser records the camera/microphone stream using the MediaRecorder API.
- The recording MIME type is `video/webm`.
- The frontend splits the recording into sequential segments of approximately five minutes.
- Each segment is uploaded as multipart form data to `POST /api/videos/upload`.
- The backend saves each file under `uploads/videos` and stores its exam ID, student ID, chunk index, filename, and upload timestamp in the `VideoChunk` table.
- Teachers can request the chunk list for an exam/student combination and stream a stored file using the video endpoint.

**Current implementation note:** The supplied project uses local filesystem storage. Cloudflare R2 or another cloud-object-storage integration is not present in the supplied source. Local storage is suitable for a development demonstration but requires a separate storage, access-control, backup, and retention design for deployment.

### 5.6 Submission, Scoring, and Review

When the student submits the exam, the frontend sends:
- Exam ID
- Answers keyed by question ID
- Tab-switch count
- Audio-violation count
- Camera-off/interruption count
- Multiple-person detection count
- Submission status

The backend calculates the score by comparing MCQ answers with the stored correct options. It saves the answers as JSON text, total question count, score, proctoring counters, status, and submission timestamp.

The teacher dashboard can view submissions and update a submission score. This manual score update can be used when reviewing answers that need instructor assessment.

**Scoring limitation in current source:** Automatic scoring is implemented for MCQs. Although subjective questions are represented in the question model/editor and answers are stored, the backend does not implement automatic subjective-answer evaluation. Subjective marking therefore requires teacher review/manual scoring.

## 6. Technology Stack

| Layer | Technology | Purpose in this project |
|---|---|---|
| Frontend | React 19 | User interface and dashboard components |
| Frontend build tool | Vite | Development server and production build |
| Routing | React Router | Navigation between authentication, dashboards, and exam room |
| HTTP client | Axios | Communication with backend REST APIs |
| UI icons | Lucide React | Interface icons |
| Styling | CSS and Tailwind CSS 4 tooling | Application styling |
| Browser recording | MediaRecorder API | Capturing WebM video segments |
| Browser media | getUserMedia API | Camera and microphone access |
| Browser monitoring | Page Visibility API, Fullscreen API, Web Audio API | Event and sound-level monitoring |
| AI / object detection | TensorFlow.js and COCO-SSD | Person detection in camera frames |
| Backend | Java 21, Spring Boot | REST API and application logic |
| Security | Spring Security | Authentication and role-based endpoint restrictions |
| Token authentication | JSON Web Token (JJWT) | Stateless authentication |
| Password security | BCrypt | Password hashing |
| Persistence | Spring Data JPA / Hibernate | Object-relational persistence |
| Database | MySQL | Persistent application data |
| Build tool | Maven | Backend dependency and build management |
| Video storage | Local filesystem (`uploads/videos`) | Stores uploaded WebM segments |

## 7. System Architecture

The project follows a frontend–backend architecture:

1. **Presentation layer:** React pages display the authentication page, teacher dashboard, student dashboard, and exam room.
2. **API communication layer:** Axios sends HTTP requests to the Spring Boot backend. A request interceptor attaches the stored JWT when available.
3. **Controller layer:** Spring REST controllers receive authentication, teacher, student, and video requests.
4. **Security layer:** Spring Security and a JWT filter validate tokens and apply role-based restrictions to teacher and student API paths.
5. **Repository layer:** Spring Data JPA repositories read and write entities in MySQL.
6. **Database layer:** MySQL stores users, exams, questions, submissions, and video metadata.
7. **File-storage layer:** Uploaded video segments are written to the backend's local `uploads/videos` directory.
8. **Browser proctoring layer:** Browser APIs and TensorFlow.js operate on the student's device during an examination.

### 7.1 High-Level Data Flow

```text
Teacher / Student Browser
          |
          v
 React Frontend (Vite)
          |
          | Axios REST requests + JWT
          v
 Spring Boot REST API (port 8081)
          |
    +-----+----------------+
    |                      |
    v                      v
Spring Security       Controllers
JWT + Role checks     Auth / Teacher / Student / Video
                           |
                           v
                    Service and Repository logic
                           |
                  +--------+---------+
                  |                  |
                  v                  v
               MySQL         Local Video Directory
          users/exams/        uploads/videos/*.webm
          questions/
          submissions/
          video metadata
```

## 8. Database Design

The JPA entity classes in the current project define the following main data entities. Exact physical column names and constraints are managed by Hibernate/JPA configuration.

### 8.1 User

| Attribute | Description |
|---|---|
| id | Primary key |
| name | User's display name |
| email | Unique login email |
| password | BCrypt-encoded password |
| role | `TEACHER` or `STUDENT` |
| resetToken | Temporary password-reset OTP |
| resetTokenExpiry | OTP expiration timestamp |

### 8.2 Exam

| Attribute | Description |
|---|---|
| id | Primary key |
| title | Examination title |
| description | Examination description |
| durationMinutes | Duration of the exam |
| createdBy | Reference to the teacher who created the exam |
| questions | One-to-many relationship with Question |

### 8.3 Question

| Attribute | Description |
|---|---|
| id | Primary key |
| questionType | `MCQ` or `SUBJECTIVE` |
| questionText | Question statement |
| optionA–optionD | MCQ options |
| correctOption | Correct MCQ option |
| exam | Reference to parent examination |

### 8.4 Submission

| Attribute | Description |
|---|---|
| id | Primary key |
| student | Reference to the student |
| exam | Reference to the examination |
| score | Obtained score |
| totalQuestions | Total questions in the exam |
| tabSwitchCount | Number of tab/document visibility violations |
| audioViolationCount | Number of sound-level alerts |
| cameraOffCount | Number of camera interruption events |
| multipleFaceCount | Counter for repeated multiple-person detections (field name used in code) |
| status | For example, `COMPLETED` or `TERMINATED_CHEATING` |
| answersJson | Student answers stored as JSON text |
| submittedAt | Submission date and time |

### 8.5 VideoChunk

| Attribute | Description |
|---|---|
| id | Primary key |
| examId | Related examination ID |
| studentId | Related student ID |
| chunkIndex | Sequential video segment number |
| fileName | Stored WebM filename |
| uploadedAt | Upload date and time |

### 8.6 Relationships

- One teacher can create multiple examinations.
- One examination contains multiple questions.
- One student can have multiple submissions across different examinations.
- Each submission belongs to one student and one examination.
- VideoChunk records identify a video segment by examination and student IDs; they are stored as metadata records rather than a direct JPA relationship to Submission.
- User roles are represented by the `Role` enum.

## 9. Backend Package Structure

Backend source root: `proctor-system/src/main/java/com/exam/proctorsystem/`

```text
com.exam.proctorsystem
├── ProctorSystemApplication.java
├── controller
│   ├── AuthController.java
│   ├── TeacherController.java
│   ├── StudentController.java
│   └── VideoController.java
├── dto
│   ├── AuthRequest.java
│   ├── AuthResponse.java
│   ├── ExamRequest.java
│   └── SubmissionRequest.java
├── entity
│   ├── Role.java
│   ├── User.java
│   ├── Exam.java
│   ├── Question.java
│   ├── Submission.java
│   └── VideoChunk.java
├── repository
│   ├── UserRepository.java
│   ├── ExamRepository.java
│   ├── QuestionRepository.java
│   ├── SubmissionRepository.java
│   └── VideoChunkRepository.java
└── security
    ├── JwtUtil.java
    ├── JwtFilter.java
    └── SecurityConfig.java
```

### Backend package responsibilities

- `controller`: Exposes REST endpoints and handles incoming requests.
- `dto`: Defines request and response data structures.
- `entity`: Defines JPA entities mapped to database tables.
- `repository`: Provides database operations through Spring Data JPA.
- `security`: Generates and validates JWTs, filters requests, configures password encoding, CORS, and role-based access.

## 10. Frontend Structure

Frontend source root: `proctor-frontend/src/`

```text
src
├── App.jsx
├── App.css
├── index.css
├── api
│   └── axiosConfig.js
├── components
│   └── ThemeToggle.jsx
├── pages
│   ├── AuthPage.jsx
│   ├── TeacherDashboard.jsx
│   ├── StudentDashboard.jsx
│   └── ExamRoom.jsx
└── assets
```

- `AuthPage.jsx`: Registration, login, and password-reset user interface.
- `TeacherDashboard.jsx`: Exam creation/editing, question management, submission review, video-chunk listing, and score update interface.
- `StudentDashboard.jsx`: Available examinations and student's submission history.
- `ExamRoom.jsx`: Exam timer, answers, camera/microphone initialization, video recording, browser monitoring, person detection, warnings, and submission.
- `api/axiosConfig.js`: Axios base URL and JWT request interceptor.
- `ThemeToggle.jsx`: Theme switching control.
- `App.jsx`: Client-side route definitions.

## 11. REST API Reference

All API routes use the `/api` base path. The frontend currently targets `http://localhost:8081/api`.

### 11.1 Authentication APIs

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Register a teacher or student |
| POST | `/api/auth/login` | Authenticate and receive JWT |
| POST | `/api/auth/forgot-password` | Generate a password-reset OTP |
| POST | `/api/auth/reset-password` | Validate OTP and set a new password |

### 11.2 Teacher APIs

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/teacher/exams` | Create an examination |
| PUT | `/api/teacher/exams/{examId}` | Update an examination |
| DELETE | `/api/teacher/exams/{examId}` | Delete an examination and its submissions |
| GET | `/api/teacher/exams` | List examinations created by the logged-in teacher |
| GET | `/api/teacher/exams/{examId}/submissions` | View submissions for an examination |
| PUT | `/api/teacher/submissions/{subId}/score` | Update a submission score |

### 11.3 Student APIs

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/student/exams` | List available examinations |
| GET | `/api/student/exams/{examId}` | Load one exam for an eligible student |
| POST | `/api/student/submit` | Submit answers and proctoring counters |
| GET | `/api/student/submissions` | List the logged-in student's submissions |

### 11.4 Video APIs

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/videos/upload` | Upload a video segment (multipart form data) |
| GET | `/api/videos/exam/{examId}/student/{studentId}` | Retrieve video-segment metadata for a student/exam |
| GET | `/api/videos/stream/{fileName}` | Stream a stored WebM file |

## 12. Examination Workflow

### Teacher workflow

1. Teacher registers or logs in.
2. The system issues a JWT and opens the teacher dashboard.
3. Teacher creates an examination by entering its title, description, duration, and questions.
4. The frontend sends the examination data to the teacher API.
5. The backend stores the examination and questions in MySQL.
6. Teacher can later edit or delete the examination.
7. After students submit, teacher opens the submission list.
8. Teacher reviews submission details and available video segments.
9. Teacher can update the score where manual review is required.

### Student workflow

1. Student registers or logs in.
2. The system issues a JWT and opens the student dashboard.
3. Student selects an available examination.
4. Backend checks whether the student has already submitted that examination.
5. Exam room displays exam information and proctoring rules.
6. Student grants camera and microphone permissions.
7. Browser initializes TensorFlow.js/COCO-SSD, enters fullscreen, and starts recording.
8. The exam timer starts and the student answers questions.
9. The browser periodically uploads recorded WebM segments and tracks configured monitoring events.
10. Student submits manually, the timer expires, or a configured violation threshold triggers submission.
11. Backend calculates the MCQ score and stores the submission and event counters.
12. Student returns to the dashboard and can view submission history.

## 13. Security and Privacy Considerations

Implemented security mechanisms:
- BCrypt password hashing.
- JWT-based stateless authentication.
- Role restrictions for `/api/teacher/**` and `/api/student/**` routes.
- CORS configuration for the local frontend origin `http://localhost:5173`.
- Student exam response omits correct MCQ answers.

Important limitations and recommendations before real deployment:
- Replace all local/demo secrets and database credentials with environment variables or a secure secrets manager. Never commit real credentials or JWT signing secrets.
- The supplied `application.properties` contains local database configuration and a JWT secret; these values must be rotated/changed before public deployment.
- The video-stream route is configured as publicly accessible in the current security configuration. Production use should enforce teacher authorization and verify that the requested teacher is allowed to view the specific exam/student recording.
- Review ownership checks for teacher operations such as editing/deleting exams and viewing/updating submissions.
- The demo password-reset flow returns the OTP in the API response. Production OTP delivery and rate limiting are required.
- Use HTTPS for authentication, camera/video upload, and all API traffic outside local development.
- Define consent, purpose limitation, retention period, deletion process, and access logging for recorded student video.
- Validate file size, file type, filename handling, and upload permissions. Apply storage quotas and cleanup policies.
- Browser-side proctoring signals can be inaccurate or bypassed; provide human review and an appeal process rather than treating model output as conclusive evidence.

## 14. Current Implementation Boundaries / Not Present in Supplied Source

The following points are important for an accurate project report:

1. **Teacher-set exam password:** The current `Exam` entity, `ExamRequest`, teacher form payload, student exam flow, and backend exam-access endpoint do not implement an exam-specific access password. Do not claim this feature is implemented unless it is added separately.
2. **Cloudflare R2:** No R2 SDK, bucket configuration, credentials, or upload integration appears in the supplied source. Videos are saved locally in `uploads/videos`.
3. **Email OTP delivery:** Password-reset OTP is generated and returned/printed for demo purposes; no email provider integration is configured.
4. **Facial recognition / identity verification:** The project uses COCO-SSD person-object detection. It does not identify the student's face or verify identity.
5. **Gaze/attention tracking:** The current code does not implement eye tracking or determine whether a student's gaze is continuously focused on the screen.
6. **Automatic subjective marking:** The backend automatically scores MCQs only. Subjective responses are stored but do not have an automatic evaluation engine.
7. **Automated test coverage:** The supplied project contains a basic Spring Boot context test; comprehensive integration, security, proctoring, and frontend tests are not evident in the archive.

## 15. Installation and Local Setup

### Prerequisites

- Java Development Kit (JDK) 21
- Maven (or use the included Maven Wrapper)
- Node.js and npm compatible with the installed Vite version
- MySQL Server
- A modern browser with camera/microphone support

### 15.1 Database setup

1. Start MySQL Server.
2. Create a database named `proctor_db` (the JDBC URL also has `createDatabaseIfNotExist=true`).
3. Create a MySQL user and password for the application, or update the datasource username/password in `proctor-system/src/main/resources/application.properties`.
4. Ensure the MySQL service is reachable at `localhost:3306`.
5. Before sharing or deploying, move credentials and the JWT secret out of the properties file and into environment variables.

### 15.2 Run the backend

Open a terminal in `ExamProctor/proctor-system`:

**Windows PowerShell:**

```powershell
.\mvnw.cmd spring-boot:run
```

**macOS/Linux:**

```bash
./mvnw spring-boot:run
```

The configured backend port is `8081`.

### 15.3 Run the frontend

Open a second terminal in `ExamProctor/proctor-frontend`:

```bash
npm install
npm run dev
```

Vite normally serves the frontend at `http://localhost:5173`. This matches the backend CORS origin configured in `SecurityConfig`.

### 15.4 Open the application

Open `http://localhost:5173` in a modern browser. Register a teacher account and a student account to test both workflows. Camera and microphone access generally require a secure browser context; localhost is treated as a development-secure context by modern browsers.

### 15.5 Build commands

Frontend production build:

```bash
npm run build
```

Frontend lint:

```bash
npm run lint
```

Backend package build:

```powershell
.\mvnw.cmd clean package
```

## 16. Configuration Reference

The main backend configuration file is:

`proctor-system/src/main/resources/application.properties`

Current configuration includes:
- Application name: `proctor-system`
- Backend port: `8081`
- MySQL database: `proctor_db`
- Hibernate schema mode: `update`
- SQL logging: enabled
- Multipart upload maximum file size: `100MB`
- Multipart request maximum size: `100MB`
- JWT expiration: `86400000` milliseconds (24 hours)

The frontend API base URL is defined in:

`proctor-frontend/src/api/axiosConfig.js`

Current value: `http://localhost:8081/api`.

## 17. Testing Scenarios for Demonstration

The following manual scenarios can be used during project demonstration and report preparation:

| Test ID | Scenario | Expected behavior based on current code |
|---|---|---|
| TC-01 | Register with a new email | Account is created and JWT is returned |
| TC-02 | Register again with same email | Duplicate registration is rejected |
| TC-03 | Login with valid credentials | JWT and user details are returned |
| TC-04 | Login with incorrect password | Authentication fails |
| TC-05 | Teacher creates an exam | Exam and questions are saved |
| TC-06 | Student views exam list | Available exams are displayed without correct MCQ options |
| TC-07 | Student opens an already submitted exam | Backend rejects another attempt |
| TC-08 | Student starts proctoring | Camera/microphone permission and AI model initialization are requested |
| TC-09 | Student switches browser tab | Violation counter/warning is updated; repeated violation can terminate the exam |
| TC-10 | Student exits fullscreen | Violation is counted |
| TC-11 | Camera track is interrupted | Camera interruption counter and warning are updated |
| TC-12 | Multiple people are detected repeatedly | Multiple-person counter increases; threshold can terminate the exam |
| TC-13 | Exam timer reaches zero | Exam is submitted with `COMPLETED` status |
| TC-14 | Video segment is uploaded | WebM file is stored locally and metadata is saved |
| TC-15 | Teacher opens a submission review | Submission data and video-chunk metadata can be retrieved |
| TC-16 | Teacher updates a score | Submission score is updated |

These are suggested manual test cases derived from the available implementation, not a claim that an automated test suite has executed all of them.

## 18. Limitations

- Video files are stored on the application server's local disk, which limits scalability and requires backup/retention management.
- AI person detection and audio-level monitoring are heuristic and may produce false positives or false negatives.
- The system depends on browser support and the student's camera/microphone hardware and permissions.
- A frontend-only browser monitoring mechanism cannot guarantee that every form of misconduct is detected.
- Subjective answers require manual evaluation.
- Exam-specific password protection and cloud video storage are not implemented in the supplied source.
- The supplied project is a development/demo implementation and requires additional security hardening before real institutional use.

## 19. Future Scope

Possible future enhancements (not currently implemented unless stated elsewhere in the code):
- Add a teacher-defined exam access password with secure password hashing and server-side verification before the student can start an exam.
- Integrate Cloudflare R2 or another object-storage provider for scalable video storage.
- Add secure, authenticated video playback with teacher/exam ownership checks.
- Integrate an email provider for password-reset OTP delivery and add rate limiting.
- Add a proper review workflow for subjective answers and teacher feedback.
- Improve monitoring with configurable thresholds, event timestamps, and a teacher review timeline.
- Add consent and privacy notices, configurable retention, and secure deletion of recordings.
- Add comprehensive unit, integration, API-security, and frontend tests.
- Add deployment configuration, environment-based secrets, logging, monitoring, and backup procedures.

## 20. Suggested Academic Report Structure

Use this project documentation as the technical reference and organize the academic report in the following order:

1. Title Page
2. Certificate / Declaration (as required by the institution)
3. Acknowledgement
4. Abstract
5. Table of Contents
6. Introduction
7. Problem Statement
8. Objectives and Scope
9. Existing System and Proposed System
10. Requirement Analysis
    - Functional requirements
    - Non-functional requirements
    - Hardware and software requirements
11. Feasibility Study
12. System Architecture
13. UML Diagrams
    - Use Case Diagram
    - Activity Diagram (teacher and student workflows)
    - Sequence Diagram (login, exam attempt, video upload, submission)
    - Class Diagram / Entity Relationship Diagram
14. Database Design
15. Module Description
16. Implementation Details
17. API Design
18. Testing and Test Cases
19. Results and Screenshots
20. Limitations
21. Future Scope
22. Conclusion
23. References

When generating the report, distinguish implemented functionality from proposed future enhancements. Do not describe Cloudflare R2, exam access passwords, email OTP delivery, facial recognition, or gaze tracking as completed features based on this version of the source.

## 21. Prompt for Generating the Project Report

You can provide this README and the complete source-code ZIP to a report-writing AI with the following instruction:

> Prepare a detailed, formal academic project report for **ExamProctor — Online Examination and Proctoring System**. Treat the supplied source code and README as the primary evidence. Explain the problem statement, objectives, scope, requirements, feasibility, architecture, module design, database entities and relationships, API endpoints, authentication and authorization, examination workflow, browser-based proctoring workflow, video-chunk upload/storage, scoring, testing scenarios, limitations, and future scope. Include clear text descriptions of the UML diagrams and ER diagram that should be drawn. Use formal academic English, consistent chapter numbering, tables where appropriate, and figure/table captions. Do not invent test results, screenshots, deployment details, performance measurements, or features. Clearly label proposed features as future scope. In particular, the current source uses local filesystem video storage, has no exam-specific access password, does not integrate Cloudflare R2 or email OTP delivery, uses COCO-SSD person detection rather than facial recognition, and automatically scores MCQs only. If information is missing, write “Not specified in the supplied implementation” rather than guessing. Add placeholders for institution name, student details, supervisor, academic session, and screenshots where required.

---

**Documentation status:** Prepared from the contents of the supplied `ExamProctor.zip` archive. The README describes the code as supplied and does not certify that the application has been fully tested or deployed in a production environment.
