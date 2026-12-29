# CodeDecode Project Documentation

> **Scope and evidence.** This guide describes the repository as inspected on 2026-12-06. Implementation statements come from source, configuration, and Flyway migrations. Architectural rationale marked **Analysis** is an interpretation, not a claim about the authors' historical decision process. This documentation audit changed only this existing document; application source, configuration, and migrations were not modified.

## 1. Project at a glance

### Non-technical explanation

CodeDecode helps a developer approach an unfamiliar public Java repository. The user adds a GitHub repository; a background worker reads and indexes its Java source; the web app then presents a browsable structure, class-dependency graph, semantic code search, and an AI assistant that answers questions using retrieved code passages and file/line citations.

### Technical overview

CodeDecode is a web application with three runtime components:

1. A React 19/Vite single-page application (SPA) for login, repository management, browsing, graphing, search, and chat.
2. A Spring Boot 4.1.3 REST API for authentication, user-owned resources, repository metadata, data access, and durable job creation.
3. A Python worker using psycopg to claim PostgreSQL jobs, clone repositories, parse Java with Tree-sitter, resolve dependencies, persist source/index data, create embeddings, run semantic retrieval, and call Gemini for question answering.

PostgreSQL 16 with pgvector is the shared durable store. Spring publishes a PostgreSQL notification after enqueueing work. Python listens on `codedecode_indexing_jobs` and also polls the job table, so notification loss does not itself lose the durable job. The SPA talks only to Spring; there is no Python HTTP API in the checked-in worker README or entry point.

### Problem, users, and value

Large or unfamiliar Java repositories are hard to understand because useful structure is spread across packages, declarations, signatures, imports, type relationships, and implementation details. Searching by exact identifier also misses concepts expressed with different words. CodeDecode combines structural indexing (for navigable symbols and dependency edges) with vector retrieval (for conceptual queries) and an LLM answer grounded in retrieved snippets.

Likely users include developers onboarding to a codebase, maintainers tracing dependencies, and interview candidates studying a project. This is an inference from product flows, not an explicit user research claim.

### Scope, limits, and alternatives

The implementation is oriented around accessible GitHub repositories and Java source. It does not show support for private GitHub credentials, arbitrary SCM providers, non-Java language indexing, or a production hosting deployment. Limits are configurable for repository size, number of files, and individual Java-file size. The graph represents class-level dependencies found by static analysis; it is not a runtime call graph. Search/QA quality depends on chunking, the selected embedding model, retrieved context, and the configured Gemini service.

Alternatives a team could consider include IDE navigation, language-server indexes, grep/full-text search, hosted code-intelligence services, or a separately operated vector service and message broker. The current implementation keeps the API, worker coordination, relational records, and vectors close to one PostgreSQL database. That reduces infrastructure count but means worker throughput, vector search, and application data share one database and operational boundary. **Analysis:** this is a reasonable early-project trade-off; the repository does not record a formal alternatives evaluation.

## 2. Implemented capabilities

| Capability | User result | Main implementation |
|---|---|---|
| Registration, login, demo login | JWT-backed session; protected pages and API | `AuthController`, `AuthService`, `SecurityConfig`, `AuthContext` |
| Repository management | Add, list, inspect, delete owned GitHub repositories | `RepositoryController`, `RepositoryService`, GitHub integration classes |
| Repository indexing | Queue, inspect, cancel, or retry work; see status | `IndexingJobService`, `indexing_jobs`, Python `JobPoller` |
| Repository explorer | Package/file structure, searchable/paged classes, class details and source | `RepositoryExplorerService`, explorer/source controllers and pages |
| Dependency graph | Filter and explore class dependency nodes/edges | `DependencyGraphService`, graph controller, `@xyflow/react` page |
| Semantic search | Submit a query and filter results; receive ranked source chunks | `SearchService`, `SemanticSearchProcessor`, pgvector retrieval |
| AI assistant | Maintain repository conversations, ask questions, display generated answer and citations | `ConversationService`, `QuestionAnswerProcessor`, Gemini client, chat components |
| Supporting UX | Form validation, route guards, loading/error handling, code highlighting, Markdown rendering | `frontend/src/utils`, routes, common/chat components |

The first six rows are product capabilities; supporting UX enables them. No feature should be assumed to exist solely because a dependency or schema field exists: the descriptions here are tied to reachable controller/UI flows.

## 3. Architecture

### High-level system

```mermaid
flowchart LR
  U[User] --> SPA[React SPA<br/>Vite]
  SPA -->|JSON REST + Bearer JWT| API[Spring Boot REST API]
  API -->|JPA / JDBC| DB[(PostgreSQL 16<br/>pgvector)]
  API -->|GitHub REST metadata| GH[GitHub API]
  API -->|pg_notify after job insert| DB
  DB -->|LISTEN notification + polling| W[Python worker]
  W -->|claim, persist, retrieve| DB
  W -->|git clone public repository| GH
  W -->|embedding inference| EMB[SentenceTransformers model]
  W -->|question-answer jobs| LLM[Gemini API]
```

### Component responsibilities

| Component | Owns / does | Communication |
|---|---|---|
| `frontend/src` | Browser routes, auth state, UI state and API calls | HTTPS/HTTP JSON to `/api/**` |
| `backend/src/main/java/com/codedecode` | REST contract, JWT checks, ownership rules, transactions, metadata, job enqueue | Spring Data JPA, JDBC and PostgreSQL notification |
| `ai-worker/app` | Job claiming and processing, cloning, parse/analysis, chunking, embeddings, retrieval, LLM request | psycopg and outbound GitHub/Gemini calls |
| `backend/src/main/resources/db/migration` | Versioned schema evolution | Flyway at backend startup |
| `infrastructure/docker` | Local PostgreSQL/pgvector service and initial extension setup | Docker Compose network/host port |

### Component and frontend/API diagram

```mermaid
flowchart TB
  subgraph Browser[React SPA]
    Routes[App routes + route guards] --> Pages[Dashboard / Explorer / Graph / Search / Chat]
    Pages --> Hooks[Feature hooks]
    Hooks --> Clients[frontend/src/api clients]
    Context[AuthContext + local storage] --> Clients
  end
  Clients -->|Authorization: Bearer| Controllers[Spring controllers]
  Controllers --> Services[Spring services]
  Services --> Repos[Spring Data repositories / JDBC]
  Repos --> PG[(PostgreSQL)]
  Services --> GitHub[GitHub metadata client]
  PG --> Worker[Python job worker]
  Worker --> PG
```

### Deployment architecture in the repository

```mermaid
flowchart LR
  subgraph DeveloperMachine[Local development machine]
    Browser[Browser :5173] --> Vite[Frontend dev server]
    Vite --> Spring[Backend :8080]
    Spring -->|host port 5433| DockerDB[(Docker PostgreSQL container :5432<br/>pgvector/pgvector:pg16)]
    Python[Python worker process] -->|DATABASE_URL| DockerDB
  end
  Spring -->|HTTPS| GitHub[GitHub API]
  Python -->|HTTPS| GitHub
  Python -->|HTTPS when QA job runs| Gemini[Gemini API]
```

This is a local topology inferred from Compose defaults, application defaults, and setup documentation. Compose defines PostgreSQL only; it does not define frontend, backend, or worker containers. No CI/CD or production deployment configuration was found in the inspected project files.

### Application startup and lifecycle

* Spring starts from `CodeDecodeApplication`. Spring Boot builds the application context and security/web/data components; Flyway migrations are configured under `classpath:db/migration`. Hibernate schema generation is explicitly disabled (`ddl-auto: none`), so migrations are the schema source of truth.
* The worker starts with `python -m app.main`. It configures logging, validates `DATABASE_URL` and lease timing, creates a psycopg pool and dedicated notification listener, assembles the poller/processors, and registers SIGINT/SIGTERM shutdown handling.
* PostgreSQL is separately initialized by Compose. `001-enable-pgvector.sql` enables the vector extension at initial container database creation. Flyway then evolves application tables when Spring starts.
* The frontend is started by Vite in development and built with `vite build`; its API base defaults to `http://localhost:8080`.

## 4. Repository map

```text
CodeDecode/
├── backend/
│   ├── pom.xml, mvnw, mvnw.cmd
│   └── src/main/java/com/codedecode/
│       ├── controller/       REST endpoints (including graph/explorer/source)
│       ├── service/          business rules and orchestration
│       ├── repository/       Spring Data persistence interfaces
│       ├── entity/           JPA domain mappings
│       ├── dto/              request/response contracts
│       ├── security/, config/ JWT and Spring Security
│       ├── integration/      GitHub and PostgreSQL notification adapters
│       └── exception/        domain and API error handling
│   └── src/main/resources/   application.yml and db/migration/V1–V6
├── ai-worker/
│   ├── requirements.txt, README.md
│   └── app/
│       ├── main.py, config/  process entry and settings
│       ├── worker/           polling, dispatch, job processors, indexing flow
│       ├── repository/       clone workspace and Java-file discovery
│       ├── parser/, analysis/ Tree-sitter parsing and semantic resolution
│       ├── chunking/, embeddings/ chunk construction and vectors
│       ├── retrieval/, rag/   vector search, prompt/context/citations, Gemini
│       └── database/          psycopg stores, claims, leases and listener
├── frontend/
│   ├── package.json, vite.config.js, index.html
│   └── src/{api,components,context,hooks,layouts,pages,routes,styles,utils}
├── infrastructure/docker/   Compose PostgreSQL and pgvector init SQL
├── docs/                     project documentation
├── .env.example              shared variable names and local defaults/placeholders
└── README.md                 short product/architecture overview
```

The tree omits generated files, virtual environments, dependencies and IDE metadata. Useful entry points are `frontend/src/main.jsx`, `backend/src/main/java/com/codedecode/CodeDecodeApplication.java`, and `ai-worker/app/main.py`. To trace a feature, begin at its React page/API module, then its controller, service, repository/entity or migration, and (for background work) worker dispatcher and processor.

### Configuration variables

Only names and purpose are listed here; secret values are intentionally omitted. `.env.example`, `frontend/.env.example`, `ai-worker/.env.example`, `application.yml`, and `ai-worker/app/config/settings.py` are the references. Some environment variable descriptions are redundant because Java and Python have separate configuration loaders.

| Variable(s) | Purpose |
|---|---|
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_HOST_PORT`, `POSTGRES_CONTAINER_PORT` | Compose database bootstrap and host/container ports |
| `DATABASE_URL` | Worker psycopg connection URL |
| `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD` | Optional Spring datasource overrides |
| `SPRING_APPLICATION_NAME`, `SERVER_PORT`, `CORS_ALLOWED_ORIGINS` | API identity, port and CORS origins |
| `JWT_SECRET`, `JWT_EXPIRATION_MS` | JWT signing key input and token lifetime |
| `GITHUB_API_BASE_URL`, `GITHUB_API_CONNECT_TIMEOUT_MS`, `GITHUB_API_REQUEST_TIMEOUT_MS` | GitHub REST metadata client configuration |
| `VITE_API_BASE_URL` | Frontend API origin at build/dev time |
| `WORKER_LOG_LEVEL`, `WORKER_POLL_INTERVAL`, `WORKER_WORKSPACE_DIR` | Worker logging, wakeup polling and temporary workspace root |
| `MAX_REPOSITORY_SIZE_MB`, `MAX_FILES_PER_REPOSITORY`, `MAX_JAVA_FILE_SIZE_BYTES`, `GITHUB_CLONE_TIMEOUT_SECONDS` | Resource bounds and clone timeout |
| `INDEXING_JOB_LEASE_SECONDS`, `INDEXING_JOB_LEASE_RENEWAL_INTERVAL_SECONDS`, `INDEXING_JOB_LEASE_RECOVERY_INTERVAL_SECONDS` | Worker lease duration, renewal and abandoned-lease recovery |
| `INDEXING_JOB_RETRY_BASE_DELAY_SECONDS`, `INDEXING_JOB_RETRY_MAX_DELAY_SECONDS`, `INDEXING_JOB_MAX_ERROR_LENGTH` | Retry backoff and stored error bound |
| `CODE_CHUNK_MAX_CHARS`, `CODE_CHUNK_OVERLAP_LINES` | Source chunk limits and overlap |
| `EMBEDDING_MODEL_NAME`, `EMBEDDING_DIMENSION`, `EMBEDDING_BATCH_SIZE` | Local embedding model, vector dimension and batch size |
| `RAG_MAX_CONTEXT_CHARS` | Maximum assembled context size |
| `LLM_PROVIDER`, `LLM_API_KEY`, `LLM_MODEL`, `LLM_TIMEOUT_SECONDS`, `LLM_MAX_OUTPUT_TOKENS`, `LLM_TEMPERATURE` | Question-answer provider configuration |

The worker loads root `.env` before `ai-worker/.env` with python-dotenv; existing environment values are not replaced by default. Spring imports an optional `../.env` relative to the backend process. Frontend `VITE_*` values are handled by Vite. Never commit real secrets in these files.

## 5. Technology stack and project-specific use

| Technology | Use in CodeDecode | Rationale / trade-off (analysis unless marked) |
|---|---|---|
| Java 25, Spring Boot 4.1.3 | REST API, dependency injection, security, JPA, validation and actuator dependency | Strong fit for layered backend and relational domain. Requires a recent JDK; dependency versions should be checked against deployment runtime. |
| Maven + Maven Wrapper | Backend dependency/build configuration in `backend/pom.xml` | Wrapper makes the Maven version reproducible for contributors. No separate frontend/worker orchestration tool is present. |
| Spring MVC/WebMVC | JSON REST controllers under `/api` | Synchronous request/response for interactive operations; long indexing/AI work is moved into jobs. |
| Spring Data JPA + Hibernate | Entities and repository queries for API-owned data | Convenient mapping and transactions; special vector/notification/job SQL uses PostgreSQL-specific code or worker SQL. `open-in-view` is off. |
| Spring Security, JJWT 0.13.0, BCrypt | Stateless bearer-token authentication and password hashing | Avoids server-side session storage; token revocation is not shown, so expiration and signing-key management matter. |
| PostgreSQL 16 + pgvector | Users, repositories, jobs, source/index records, conversations, chunks and vectors | One durable store simplifies coordination and joins. Relational and vector workloads contend; ANN vector index was not found in migrations. |
| Flyway | Ordered schema migrations V1–V6 | Explicit schema history; Hibernate DDL is disabled. Initial pgvector extension is separately enabled by Docker init SQL. |
| Python 3.12+ | Background worker | Separates CPU/model/repository tasks from API latency. Uses a shared DB schema, so Java and Python must keep SQL contracts aligned. |
| psycopg 3 + psycopg pool | Worker connections, transactions, LISTEN and PostgreSQL-specific claiming/lifecycle operations | Direct access supports `SKIP LOCKED`, `LISTEN/NOTIFY`, and vector SQL. Pool is configured with small fixed bounds. |
| Tree-sitter + tree-sitter-java | Concrete syntax tree parsing of Java | Handles syntax structure without compiling arbitrary projects. It is not a Java compiler/type checker; resolution is static and bounded by indexed repository evidence. |
| SentenceTransformers `all-MiniLM-L6-v2` | Local chunk/query embeddings; configured dimension is 384 | No hosted embedding request is required by current code. Model inference has download, memory and CPU/GPU cost; quality is model-specific. |
| Gemini via `google-genai` | Generates answers for `question_answer` jobs | Provider adapter keeps the worker's RAG flow separate from the API. Requires an external key/network and has provider latency/rate limits. |
| React 19 + React DOM | SPA rendering | Component model maps to feature pages and reusable UI; browser session state is client-managed. |
| React Router 7 | Login/register and protected repository routes | URL-driven feature navigation. Frontend guards improve UX; API security remains authoritative. |
| Vite 8 + React plugin | Frontend development server and production bundler | Fast local iteration; this repository defines no frontend test script. |
| `@xyflow/react` | Dependency graph rendering and interaction | Graph UI uses custom class nodes and controls; visual layout logic is also in `graphLayout.js`. |
| `highlight.js` and custom Java highlighter | Source display highlighting | Highlighting is presentation only and does not parse or validate source semantics. |
| `react-markdown`, `remark-gfm` | Render assistant messages and Markdown tables/lists | Makes generated explanations readable; rendering untrusted model text should remain constrained to safe Markdown behavior. |
| Docker Compose | Local PostgreSQL/pgvector service | Only database is containerized in the checked-in Compose file; other services run separately. |

No evidence was found of Redis, Kafka, RabbitMQ, a remote embedding API, a Java compiler invocation, or a separate vector database.

## 6. Frontend architecture

`frontend/src/main.jsx` mounts the app; `App.jsx` creates `BrowserRouter`, wraps routes in `AuthProvider`, and declares public-only `/login` and `/register` routes plus protected dashboard/repository routes. `ProtectedRoute` and `PublicOnlyRoute` redirect based on current auth state. `DashboardLayout` hosts common navigation/sidebar structure.

| UI area | Page and notable components/hooks |
|---|---|
| Authentication | `LoginPage`, `RegisterPage`, `AuthContext`, `useAuth`, `FormField`, validation utilities |
| Dashboard and repositories | `DashboardPage`, `useDashboardRepositories`, `RepositoryList`, `RepositoryCard`, add/delete dialogs, job list/status components |
| Explorer | `RepositoryExplorerPage`, `useRepositoryExplorer`, `PackageFileTree`, `ClassDetailPanel`, `SourceCodeViewer` |
| Graph | `DependencyGraphPage`, `GraphControlsBar`, `ClassGraphNode`, `GraphInspectorPanel`, `GraphErrorBoundary`, `graphLayout.js` |
| Semantic search | `SemanticSearchPage`, `useSemanticSearch`, search filter/result components |
| Assistant | `AiAssistantPage`, `useConversationChat`, `ConversationSidebar`, `ChatInput`, `ChatMessage`, `CitationList`, `MarkdownRenderer` |

Feature API wrappers are split by concern in `frontend/src/api/{auth,repositories,jobs,explorer,graph,search,conversations}.js`. `client.js` adds JSON headers, obtains the stored bearer token, parses the common response wrapper, turns network/HTTP errors into `ApiClientError`, and invokes an unauthorized handler after authenticated 401 responses. Auth session state is saved/loaded by `utils/storage.js`; tokens are therefore held in browser storage rather than an HttpOnly cookie. The exact storage primitive is implemented in that utility and should be reviewed before production threat modeling.

Feature hooks own request and UI state, including loading and error handling. Forms use explicit frontend validation plus backend Bean Validation. The source viewer uses the stored source response and line-aware highlighting. The graph API returns nodes and edges; `@xyflow/react` renders them and the frontend layout utility arranges them. Search and chat operate on asynchronous jobs: the UI submits work and later reads the job result/state. The frontend does not call the Python worker directly.

## 7. Spring Boot backend

### Request lifecycle and layers

For a protected request, the servlet security chain runs `JwtAuthenticationFilter` before username/password authentication. The filter validates the signed token and loads its user through `CustomUserDetailsService`; `CurrentUserService` exposes the authenticated user identity. A controller validates path/query/body inputs and delegates to a service. Services enforce ownership/state rules and transaction boundaries, then use Spring Data repositories/JDBC. The result is mapped to DTOs and wrapped as `ApiResponse`; `GlobalExceptionHandler` maps known failures and validation/security errors into JSON error responses.

The design uses constructor injection. `@Transactional` is applied to multi-step changes such as job creation and question submission; `readOnly` transactions cover several listing/detail operations. `ResourceOwnershipService` is central to checking that requested repository, job, or conversation belongs to the current user. The migrations reinforce repository/user consistency with composite foreign keys.

### Backend package landmarks

* Entry point: `CodeDecodeApplication.java`.
* Controllers: `AuthController`, `RepositoryController`, `IndexingJobController`, `ConversationController`, `SearchController`, plus explorer, graph, and source controllers.
* Main business services: `AuthService`, `RepositoryService`, `IndexingJobService`, `ConversationService`, `SearchService`, `RepositoryExplorerService`, `DependencyGraphService`, `SourceCodeRetrievalService`, `ResourceOwnershipService`.
* Security: `SecurityConfig`, `JwtService`, `JwtAuthenticationFilter`, `CustomUserDetailsService`, `CurrentUserService`, and principal types.
* Integration: `GitHubRepositoryUrlValidator` and `GitHubRepositoryMetadataClient`; `IndexingJobNotificationPublisher` calls `pg_notify`.
* Persistence: entities and Spring Data interfaces under `entity/` and `repository/`.

### Backend exception and transaction behavior

The exception package defines not-found, invalid credentials, duplicate email/repository/job, invalid state, inaccessible GitHub repository, rate limit/unavailable API, and source/range errors. `GlobalExceptionHandler` normalizes API failures. Unknown/unexpected worker exceptions are logged and recorded against jobs. The Java and Python sides use separate transaction managers/connections; a backend transaction creating a row and publishing `pg_notify` relies on PostgreSQL's transactional notification delivery semantics. The notification payload is empty; the job row is authoritative.

## 8. API reference

All paths below are relative to the backend origin (default port 8080). Unless marked public, all `/api/**` routes require a valid Bearer JWT. Responses use `ApiResponse` (`success`, `message`, `data`, and/or `errors`); exact DTO fields are defined under `backend/src/main/java/com/codedecode/dto`. Success statuses below are visible in controllers. Error status mapping is centralized in `GlobalExceptionHandler`; validation failures, missing resources, unauthenticated access, forbidden access, and domain conflicts can occur as applicable. The table intentionally avoids guessing every framework-generated error code.

| Method and path | Purpose / inputs | Success |
|---|---|---|
| `POST /api/auth/register` (public) | `RegisterRequest`; validated email/name/password fields | 201, `AuthResponse` |
| `POST /api/auth/login` (public) | `LoginRequest` credentials | 200, `AuthResponse` |
| `POST /api/auth/demo` (public) | No body; invokes demo-account login logic | 200, `AuthResponse` |
| `POST /api/repositories` | `AddRepositoryRequest` with GitHub URL | 201, `RepositoryResponse` |
| `GET /api/repositories` | List current user's repositories | 200, repository list |
| `GET /api/repositories/{repositoryId}` | Owned repository detail | 200, `RepositoryResponse` |
| `DELETE /api/repositories/{repositoryId}` | Delete an owned repository and cascading data | **200 OK**, success envelope with `data: null` |
| `POST /api/repositories/{repositoryId}/jobs` | Create repository-index job | **201 Created**, `IndexingJobResponse` |
| `GET /api/repositories/{repositoryId}/jobs` | List jobs for owned repository | 200, job list |
| `GET /api/jobs/{jobId}` | Read owned job status/result/error | 200, `IndexingJobResponse` |
| `POST /api/jobs/{jobId}/cancel` | Cancel only queued/retry-wait jobs | 200, updated job |
| `POST /api/jobs/{jobId}/retry` | Requeue only failed job and reset attempt/lease/error fields | 200, updated job |
| `GET /api/repositories/{repositoryId}/structure` | Optional `packageName`, `pathQuery`; repository package/file structure | 200, `RepositoryStructureResponse` |
| `GET /api/repositories/{repositoryId}/classes` | Optional `packageName`, `kind`, `query`, `page` (0), `size` (20, 1–100), `sortBy` (QUALIFIED_NAME), `sortDir` (ASC) | 200, paged class list |
| `GET /api/repositories/{repositoryId}/classes/{classId}` | Class details, members, dependencies | 200, `ClassDetailResponse` |
| `GET /api/repositories/{repositoryId}/dependency-graph` | Optional `dependencyType`, `startClassId`, `direction` (BOTH), `maxDepth` (0–20), `maxNodes` (1–1000) | 200, graph nodes/edges |
| `GET /api/repositories/{repositoryId}/files/{fileId}/source` | Source file content for an owned repository | 200, `FileSourceResponse` |
| `GET /api/repositories/{repositoryId}/classes/{classId}/source` | Source surrounding class declaration | 200, `ClassSourceResponse` |
| `POST /api/repositories/{repositoryId}/search` | `SemanticSearchRequest`; creates semantic search job | 202, `SemanticSearchJobResponse` |
| `GET /api/repositories/{repositoryId}/search/{searchId}` | Retrieve owned search job/result | 200, semantic search job response |
| `POST /api/repositories/{repositoryId}/conversations` | Optional `CreateConversationRequest` title | 201, conversation |
| `GET /api/repositories/{repositoryId}/conversations` | List owned repo conversations | 200, conversation list |
| `GET /api/conversations/{conversationId}` | Conversation plus messages | 200, detail response |
| `POST /api/conversations/{conversationId}/messages` | `SubmitQuestionRequest`; persists user message and queues QA job | 202, question/job status response |

### Request contracts, response envelope, and error mapping

Request records define these validated JSON properties:

| Request DTO | Fields and verified constraints |
|---|---|
| `RegisterRequest` | `email`: nonblank, valid email, at most 254 chars; `displayName`: nonblank, at most 100 chars; `password`: nonblank, 8–72 chars |
| `LoginRequest` | `email`: nonblank, valid email, at most 254 chars; `password`: nonblank, at most 72 chars |
| `AddRepositoryRequest` | `repositoryUrl`: nonblank, at most 2048 chars; URL shape is then checked by `GitHubRepositoryUrlValidator` |
| `SemanticSearchRequest` | `query`: nonblank, at most 1000 chars; optional `topK` 1–50, `minSimilarity` -1.0–1.0, `chunkTypes` string set and `sourceFileId` UUID |
| `CreateConversationRequest` | Optional body; optional `title` at most 200 chars |
| `SubmitQuestionRequest` | `question`: nonblank, at most 4000 chars |

A success response always contains `success`, `message`, `data`, `timestamp`, and `errors` (empty on success). A failure has `success: false`, `data: null`, timestamp, and one or more `{code, field, message}` error objects. `GlobalExceptionHandler` maps DTO/query validation and malformed bodies to 400; missing resources to 404; duplicate email/repository, invalid job state, and duplicate active indexing to 409; invalid credentials to 401; GitHub API unavailability/rate limit to 503; and unexpected exceptions to a generic 500 while logging the exception. Spring Security authentication failures may be handled by the security entry point as well; inspect `SecurityConfig` when changing that behavior.

A status correction matters for clients: repository-index job creation returns **201**, while semantic-search and question submission return **202**. Repository deletion returns **200** with the normal success envelope and null data, not 204. These are the concrete `ResponseEntity` choices in the controllers.

Controller source is the definitive URL authority: `SearchController` has base `/api/repositories/{repositoryId}/search`; `SourceCodeController` has base `/api/repositories/{repositoryId}`; `DependencyGraphController` has base `/api/repositories/{repositoryId}/dependency-graph`. File-source retrieval also accepts optional `startLine` and `endLine`. There is no synchronous endpoint in this inventory that directly waits for indexing, search inference, or Gemini generation.

## 9. Database architecture

### Migration history

| Migration | Schema change |
|---|---|
| V1 `create_users_repositories_and_indexing_jobs` | Users, repositories and durable job queue, including job status/type/payload, attempts, availability, leases, idempotency and indexes |
| V2 `create_repository_source_and_java_index` | Source files, Java packages, classes, members, dependency records, code chunks and embeddings with repository-scoped keys and constraints |
| V3 `create_conversations_and_messages` | Conversation and ordered messages with citations JSON and optional job association |
| V4 `add_password_hash_to_users` | Password hash and nonblank constraint when present |
| V5 `create_source_file_contents` | Full source content/hash table separated from source metadata |
| V6 `add_semantic_search_to_indexing_jobs` | Adds `semantic_search` job type and JSON result object |

`infrastructure/docker/init/001-enable-pgvector.sql` enables the extension for a new Compose volume. Flyway scripts live in `backend/src/main/resources/db/migration`; DDL ownership is migration-based.

### Tables and relationships

```mermaid
erDiagram
  USERS ||--o{ REPOSITORIES : owns
  REPOSITORIES ||--o{ INDEXING_JOBS : schedules
  REPOSITORIES ||--o{ SOURCE_FILES : contains
  REPOSITORIES ||--o{ JAVA_PACKAGES : defines
  JAVA_PACKAGES o|--o{ SOURCE_FILES : groups
  SOURCE_FILES ||--o{ CLASSES : declares
  CLASSES ||--o{ CLASS_MEMBERS : has
  CLASSES ||--o{ CLASS_DEPENDENCIES : source
  CLASSES o|--o{ CLASS_DEPENDENCIES : resolved_target
  SOURCE_FILES ||--o{ CODE_CHUNKS : split_into
  CLASSES o|--o{ CODE_CHUNKS : contextualizes
  CODE_CHUNKS ||--o{ CODE_EMBEDDINGS : represented_by
  SOURCE_FILES ||--o| SOURCE_FILE_CONTENTS : stores
  USERS ||--o{ CONVERSATIONS : owns
  REPOSITORIES ||--o{ CONVERSATIONS : scoped_to
  CONVERSATIONS ||--o{ MESSAGES : contains
  INDEXING_JOBS o|--o| MESSAGES : answers
```

Key design details: application identifiers are UUIDs; timestamps are `timestamptz`; structured job payloads/results and message citations use JSONB; modifier sets use text arrays; vectors use pgvector `vector`. Composite `(id, repository_id)` unique keys and composite foreign keys prevent many cross-repository references. Repository deletion cascades into its indexed content, jobs, and conversations. A dependency target can be null to retain an unresolved target name. `code_embeddings` is unique per chunk/model and checks that declared dimension equals `vector_dims(embedding)`.

Important indexes include owner/repository lookup, jobs by repository and availability, expired processing leases, partial idempotency key uniqueness, classes by repository/name, source file revision/path uniqueness, dependency source/target, messages by conversation/order, and embedding repository/model. The migrations show a regular B-tree index for repository/model, but no approximate-nearest-neighbor HNSW/IVFFlat index. Therefore the exact vector query may scan/filter more data as repositories grow; actual query plan depends on workload and PostgreSQL settings.

### Column-level schema reference

Types and nullability below reflect Flyway DDL. PK, FK, UQ, and CK mean primary key, foreign key, unique constraint, and check constraint. UUID IDs default to `gen_random_uuid()` unless noted; timestamps default to `now()`.

| Table | Columns and key constraints |
|---|---|
| `users` (V1, V4) | `id uuid PK`; `email text NOT NULL`; `display_name text NOT NULL`; `created_at`, `updated_at timestamptz NOT NULL`; `password_hash text NULL` (V4). Lowercased email has a unique index; email/name cannot be blank; optional hash cannot be blank. |
| `repositories` (V1) | `id uuid PK`; `owner_user_id uuid NOT NULL FK users ON DELETE CASCADE`; `name`, `full_name`, `clone_url text NOT NULL`; `default_branch`, `last_indexed_revision text NULL`; `created_at`, `updated_at timestamptz NOT NULL`. `(id,owner_user_id)` unique; `(owner_user_id,full_name)` unique; names/URL nonblank. |
| `indexing_jobs` (V1, V6) | `id uuid PK`; `repository_id uuid NOT NULL FK repositories ON DELETE CASCADE`; `job_type`, `status text NOT NULL`; `payload jsonb NOT NULL` default `{}`; `result jsonb NULL` (V6); `idempotency_key text NULL`; `attempt_count integer NOT NULL` default 0; `max_attempts integer NOT NULL` default 5; `available_at timestamptz NOT NULL`; `claimed_by text`, `claim_token uuid`, `lease_expires_at timestamptz`, `last_error text` nullable; `created_at`, `updated_at timestamptz NOT NULL`; `started_at`, `completed_at timestamptz NULL`. Type/status, object JSON, attempts, and nonblank idempotency key are checked; partial unique `(repository_id,idempotency_key)` when key exists. |
| `source_files` (V2) | `id uuid PK`; `repository_id uuid NOT NULL FK repositories ON DELETE CASCADE`; `revision`, `path text NOT NULL`; `content_hash text`, `language text`, `size_bytes bigint` nullable; `created_at`, `updated_at timestamptz NOT NULL`; `package_id uuid NULL`, composite FK `(package_id,repository_id)` to package with package ID set null on package deletion. Unique `(repository_id,revision,path)` and `(id,repository_id)`; revision/path nonblank, size nonnegative when present. |
| `java_packages` (V2) | `id uuid PK`; `repository_id uuid NOT NULL FK repositories ON DELETE CASCADE`; `package_name text NOT NULL`; `created_at timestamptz NOT NULL`; unique `(repository_id,package_name)` and `(id,repository_id)`. |
| `classes` (V2) | `id uuid PK`; `repository_id`, `source_file_id uuid NOT NULL`, composite FK to file/repository with cascade; `qualified_name`, `simple_name`, `kind text NOT NULL`; `modifiers text[] NOT NULL` default empty; `super_class_name text NULL`; `start_line`, `end_line integer NULL`; `created_at timestamptz NOT NULL`. Unique source-file/qualified-name and `(id,repository_id)`; kind is class/interface/enum/record/annotation; names nonblank and line bounds positive/ordered. |
| `class_members` (V2) | `id uuid PK`; `repository_id`, `class_id uuid NOT NULL`, composite FK to class/repository with cascade; `member_kind`, `name`, `signature text NOT NULL`; `field_type`, `return_type text NULL`; `parameters jsonb NOT NULL` default `[]`; `modifiers text[] NOT NULL` default empty; `start_line`, `end_line integer NULL`; `created_at timestamptz NOT NULL`. Unique `(class_id,member_kind,signature)`; kind method/field/constructor; parameters array; fields require field_type; names/signature nonblank; line bounds checked. |
| `class_dependencies` (V2) | `id uuid PK`; `repository_id`, `source_class_id uuid NOT NULL`, composite FK to class/repository with cascade; `target_class_id uuid NULL`, composite FK with target ID set null; `target_qualified_name`, `dependency_kind text NOT NULL`; `created_at timestamptz NOT NULL`. Unique `(source_class_id,target_qualified_name,dependency_kind)`; target nonblank; kind constrained to V2 values. |
| `code_chunks` (V2) | `id uuid PK`; `repository_id`, `source_file_id uuid NOT NULL`, composite FK to file/repository with cascade; `class_id uuid NULL`, composite FK to class/repository with cascade; `chunk_index integer NOT NULL`; `content text NOT NULL`; `content_hash text NULL`; `start_line`, `end_line integer NULL`; `metadata jsonb NOT NULL` default `{}`; `created_at timestamptz NOT NULL`. Unique `(source_file_id,chunk_index)` and `(id,repository_id)`; nonnegative index, nonblank content, object metadata, valid line range. |
| `code_embeddings` (V2) | `id uuid PK`; `repository_id`, `code_chunk_id uuid NOT NULL`, composite FK to chunk/repository with cascade; `embedding_model text NOT NULL`; `embedding_dimension smallint NOT NULL`; `embedding vector NOT NULL`; `created_at timestamptz NOT NULL`. Unique `(code_chunk_id,embedding_model)`; model nonblank; dimension 1–16000 and equal to `vector_dims(embedding)`. |
| `source_file_contents` (V5) | `source_file_id uuid PK`; `repository_id uuid NOT NULL`; composite FK to file/repository with cascade; `content`, `content_hash text NOT NULL`; `created_at`, `updated_at timestamptz NOT NULL`; hash nonblank. Primary key makes this one-to-one with a source file. |
| `conversations` (V3) | `id uuid PK`; `owner_user_id`, `repository_id uuid NOT NULL`; owner FK to user cascades; composite repository/owner FK cascades; `title text NULL`; `created_at`, `updated_at timestamptz NOT NULL`; `(id,repository_id)` unique. |
| `messages` (V3) | `id uuid PK`; `conversation_id uuid NOT NULL FK conversations ON DELETE CASCADE`; `message_index integer NOT NULL`; `role`, `content text NOT NULL`; `citations jsonb NOT NULL` default `[]`; `job_id uuid NULL FK indexing_jobs ON DELETE SET NULL`; `created_at timestamptz NOT NULL`. Unique `(conversation_id,message_index)` and nullable `job_id`; nonnegative index, role user/assistant/system, nonblank content, citations array, linked job requires assistant role. |

The migration DDL does not add triggers for automatically changing `updated_at`; services and worker SQL set it on paths that update those columns. Do not assume every update refreshes it without checking the corresponding code.

### Table ownership and operations

The API owns account, repository metadata, conversation creation, user messages, and job creation/status controls. The worker reads jobs and repository metadata, then writes source files/content, package/class/member/dependency index, chunks/embeddings, assistant messages, search results, and job lifecycle fields. API and worker both access `indexing_jobs`, making it the coordination record. User isolation is enforced through ownership checks and repository-scoped foreign keys; this is application-level authorization plus relational consistency, not PostgreSQL row-level security.

## 10. Authentication and authorization

1. Registration is a public `POST /api/auth/register`. Bean validation checks the request; `AuthService` checks duplicate email, hashes the password with `BCryptPasswordEncoder`, persists the user, and returns a JWT-auth response.
2. Login is public. Spring's `AuthenticationManager` and user-details service verify the submitted password using the password encoder. `JwtService` signs a token with email as subject and a `userId` claim, with configured expiry.
3. The browser stores the returned session using `utils/storage.js`. `api/client.js` sends `Authorization: Bearer <token>` on authenticated requests.
4. `JwtAuthenticationFilter` parses/verifies signature and expiration, loads the user, and sets the security context. Protected controllers use `CurrentUserService` and `ResourceOwnershipService` to scope access.
5. A 401 response triggers the frontend unauthorized handler, which clears local session state. There is no server-side logout endpoint or token revocation list shown; client logout clears local state, while a copied token remains usable until expiry or signing-key invalidation.

```mermaid
sequenceDiagram
  participant U as User
  participant F as React/AuthContext
  participant A as AuthController/AuthService
  participant D as PostgreSQL
  participant J as JwtService
  U->>F: Submit registration details
  F->>A: POST /api/auth/register
  A->>D: Save user with BCrypt hash
  D-->>A: User persisted
  A->>J: Generate signed token
  J-->>A: JWT with subject, userId, expiry
  A-->>F: 201 AuthResponse
  F->>F: Persist session and update context
```

```mermaid
sequenceDiagram
  participant Browser
  participant Filter as JwtAuthenticationFilter
  participant JWT as JwtService
  participant Users as UserDetailsService
  participant API as Controller/Service
  participant DB as PostgreSQL
  Browser->>Filter: Request with Bearer token
  Filter->>JWT: Verify signature, claims, expiry
  Filter->>Users: Load current user
  Filter->>API: Continue authenticated request
  API->>DB: Ownership-scoped read/write
  DB-->>API: Result
  API-->>Browser: JSON ApiResponse
```

Security config disables CSRF, form/basic login and server sessions, permits only register/login/demo POSTs, and requires authentication for all other requests. CORS origins are configurable and wildcard origins are filtered out. Password hashes are not returned through the auth response. The demo route is publicly accessible; its account behavior is in `AuthService` and should be treated as a demo-only capability.

## 11. Java repository analysis and indexing

### End-to-end stages

```mermaid
flowchart TD
  A[User adds GitHub repository] --> B[Backend validates URL and reads GitHub metadata]
  B --> C[Repository row saved]
  C --> D[User requests indexing; job row committed]
  D --> E[pg_notify wake-up + worker polling]
  E --> F[Worker claims job with lease/token]
  F --> G[Clone into job workspace]
  G --> H[Discover eligible .java files under configured bounds]
  H --> I[Read source and parse with Tree-sitter Java grammar]
  I --> J[Extract package/imports, declarations, members, source locations]
  J --> K[Resolve dependency names within indexed declarations/import/package context]
  K --> L[Persist source metadata/content and Java index]
  L --> M[Build chunks and normalized embeddings]
  M --> N[Persist chunks/vectors]
  N --> O[Mark job succeeded; clean temporary workspace]
```

The API validates public GitHub URL shape and calls GitHub REST for repository metadata; the worker later clones the repository. The worker does not receive an uploaded archive from the browser. `WorkspaceManager` creates a per-job temporary workspace and cleans it in `finally`; `JavaFileDiscoverer` walks source while excluding VCS/IDE/build/dependency folders and enforcing configured size/file limits.

`JavaAnalysisPipeline` orchestrates Tree-sitter parsing. `java_parser.py` creates a parser from `tree-sitter` and `tree-sitter-java`; parser helpers extract source spans and line locations. Analysis modules split responsibility across package/import extraction, type declarations, members, dependency candidate extraction and resolution. Declarations include classes, interfaces, enums, records, and annotation types. Members include methods, fields, and constructors with signatures, modifiers, parameter/return/field type data, and line ranges. The parser is syntax-driven and does not compile the repository or execute its build.

Dependency edges preserve a `target_qualified_name` and a dependency kind. When a target resolves to a class in the same indexed repository, `target_class_id` is populated; unresolved or external-library names remain represented without a target ID. Kinds include extends, implements, imports, calls, instantiates, field/parameter/return types, annotations and other. Resolution is best-effort static analysis: Java overload resolution, reflection, generated sources, classpath/library symbols, and all dynamic call behavior are not equivalent to compiler analysis.

Worker persistence is in `ai-worker/app/database/java_index.py`, `dependency_resolution.py`, and `source_contents.py`. Old/indexed records are scoped to repository/revision and cleaned/replaced by pipeline operations; inspect `RepositoryIndexingPipeline` and stores together when changing indexing semantics. After structural persistence, the chunker makes code chunks with metadata, line bounds and optional class association. `CodeEmbeddingGenerator` loads/caches SentenceTransformer once, batches chunk encoding, normalizes vectors, and checks the configured 384-dimensional contract before persistence.

### Source revision and code navigation

The repository row stores canonical GitHub identity/default branch metadata (see `CodeRepository` and V1). Source file records include revision/path/hash/language/size; full text lives separately in `source_file_contents`. This allows the explorer to serve source without recloning for each UI visit. To investigate parser behavior start at `worker/indexing_pipeline.py`, then `repository/discovery.py`, `parser/java_parser.py`, `analysis/pipeline.py`, `analysis/dependencies.py` / `dependency_resolver.py`, and `database/java_index.py`.

## 12. Asynchronous job processing

`indexing_jobs` is the durable source of truth. Types are `repository_index`, `question_answer`, and `semantic_search`; statuses include queued, processing, retry-wait, succeeded, failed and cancelled. Job payload/result are JSON objects. The API saves a job and calls `pg_notify('codedecode_indexing_jobs', '')`; PostgreSQL delivers transactional notifications on commit. The worker listener ignores payload and sets a wakeup event. A timed poll also checks ready jobs, so notifications are hints rather than queue contents.

```mermaid
sequenceDiagram
  participant UI as React UI
  participant API as Spring API
  participant DB as PostgreSQL
  participant N as LISTEN/NOTIFY listener
  participant P as JobPoller/Dispatcher
  participant H as Processor
  UI->>API: Create indexing/search/question request
  API->>DB: Insert job (and related message if QA)
  API->>DB: pg_notify channel
  API-->>UI: 202 Accepted with job id/status
  DB-->>N: Notification (payload ignored)
  N->>P: Set wake-up event
  P->>DB: Claim eligible job (poll also runs periodically)
  DB-->>P: Claimed job + claim token/lease
  P->>H: Dispatch by job_type
  H->>DB: Persist output and status using claim token
  UI->>API: Poll job status/result
  API->>DB: Read owned job
  DB-->>UI: Current job state/result
```

`JobClaimer` claims ready work atomically (database-side locking prevents two workers from owning the same row); claim tokens fence stale workers. `JobLeaseManager` renews leases while processing and recovers expired processing leases. `JobDispatcher` routes job types. `JobLifecycleUpdater` checks claim identity for success/failure updates, records attempts/error, and applies bounded retry backoff for retryable failures. Explicit API retry resets failed job attempt/lease/error state. API cancellation is limited to queued/retry-wait jobs; it does not interrupt a currently executing processor.

The worker handles SIGINT/SIGTERM by stopping new claims, waiting for the active processing path/poller shutdown, stopping the listener thread and closing the pool. Repository job workspaces are cleaned after processing. If a process dies mid-job, lease expiry/recovery permits subsequent handling. Exact retry attempt count and delay policy are defined in `ai-worker/app/database/jobs.py`, `lifecycle.py`, and settings; they should be read there before changing operational expectations.

## 13. Semantic search and embeddings

Indexing chunks Java source (including declaration-aware context where available), records content hash, file/class association and source line bounds, then generates normalized vectors with the configured local model. Vector rows record model name and dimension. Chunk metadata captures kind/name and qualified class context used for filters and result display.

Search is asynchronous. `SearchService` validates ownership/request and creates a `semantic_search` job carrying query and optional top-k, similarity threshold, chunk types and source-file filter. Worker `SemanticSearchProcessor` validates payload, embeds the query with the same model, runs repository-scoped pgvector similarity search, serializes chunk/file/class/source-line details into `indexing_jobs.result`, and marks the job complete. The frontend reads the job response and renders result cards.

```mermaid
flowchart LR
  Source[Java source] --> Chunk[JavaCodeChunker]
  Chunk --> Stored[(code_chunks)]
  Chunk --> Model[SentenceTransformer]
  Model --> Vec[(code_embeddings vector)]
  Query[User query] --> Job[semantic_search job]
  Job --> QModel[Same embedding model]
  QModel --> SQL[pgvector distance + repository/filter constraints]
  Stored --> SQL
  Vec --> SQL
  SQL --> Ranked[Top matches and similarity]
  Ranked --> Result[indexing_jobs.result]
  Result --> UI[Search result cards with file/line/class]
```

The configured model defaults to `sentence-transformers/all-MiniLM-L6-v2`; dimension defaults to 384. Similarity thresholds and top-k are validated in the worker; default constants and the SQL operator/order are defined in `retrieval/semantic_search.py` and `retrieval/vector_search.py`. The checked-in migrations do not create an ANN index, so current search is exact SQL vector ordering unless database/runtime state adds an index outside migrations. No score should be interpreted as a calibrated probability.

## 14. RAG and LLM question answering

The user creates a conversation for a repository and sends a question. The API locks the conversation row for update, checks ownership, appends the user message with the next ordered index, updates conversation time, creates a `question_answer` job with conversation/message/question identifiers, and notifies the worker within the service transaction. The response is 202 with user message and job state; the UI later reloads the conversation to see the assistant response.

The worker loads conversation history (bounded by a configured history limit), runs semantic search restricted to that repository, builds context under `RAG_MAX_CONTEXT_CHARS`, constructs a system/user prompt, and calls the configured LLM adapter. Current concrete adapter is Gemini through the official `google-genai` package; provider/model/key/timeout/output-token/temperature are settings. `ContextBuilder`, `RagPromptBuilder` and citation utilities connect retrieved chunks and references to the prompt/answer flow. The LLM generates natural language; application code controls retrieval, repository scope, prompt assembly, source metadata, persistence and citation payload. Citations are grounded in retrieved chunk/file/line records; they are not independent proof that generated prose is correct.

```mermaid
sequenceDiagram
  participant UI as Chat UI
  participant API as ConversationController/Service
  participant DB as PostgreSQL
  participant W as Python QA processor
  participant R as Semantic retriever
  participant G as Gemini
  UI->>API: POST message with question
  API->>DB: Lock owned conversation; append user message
  API->>DB: Insert question_answer job + notify
  API-->>UI: 202 user message + job id
  W->>DB: Claim job; load conversation/history/repository
  W->>R: Embed question and retrieve repository chunks
  R->>DB: pgvector query and source metadata lookup
  DB-->>R: Ranked chunks with paths/line spans
  R-->>W: Retrieved context
  W->>W: Build bounded context, prompt and citation references
  W->>G: Generate answer
  G-->>W: Text (and optional usage metadata)
  W->>DB: Save assistant message/citations and complete job
  UI->>API: Reload conversation or check job
  API->>DB: Read messages/status
  DB-->>UI: Answer and citations
```

Provider failures are mapped into authentication, rate-limit, timeout, response and retryable provider errors in `gemini_client.py`/`llm_client.py`. Search or LLM outages therefore affect queued job completion rather than blocking the original API request. The exact citation schema and prompt policy live in `rag/citations.py`, `rag/context.py`, and `rag/prompt.py`; conversation/message response DTOs define what the UI receives.

## 15. End-to-end feature traces

### Authentication and account creation traces

**Registration:** `RegisterPage` submits through `AuthContext.register()` -> `api/auth.js` -> `POST /api/auth/register`. `AuthController.register()` validates `RegisterRequest` and calls `AuthService.register()`. The service trims/lowercases email, rejects the reserved demo email or an existing account, BCrypt-hashes the password, `saveAndFlush`es `UserEntity`, and translates a unique-index race into `EmailAlreadyRegisteredException` (409). `JwtService` creates the bearer token; the controller returns 201 and `AuthResponse`. `AuthContext.applyAuthResponse()` stores the session using `utils/storage.js`, updates React auth state, and route guards render the protected dashboard. Validation errors return 400.

**Login:** `LoginPage` calls `AuthContext.login()` -> `api/auth.js` -> `POST /api/auth/login` -> `AuthController.login()` -> `AuthService.login()`. The service normalizes email and delegates password verification to Spring `AuthenticationManager` and its configured user-details/password encoder chain. A valid principal becomes a JWT response. Bad credentials or unknown username become the same `InvalidCredentialsException` (401). On success the frontend stores the token and protected routes render; the server creates no session.

**Demo login:** the auth context calls public `POST /api/auth/demo`. `AuthService.loginAsDemoUser()` creates or finds a fixed demo user, using an encoded random password when creating it, creates the public sample repository record if absent, and returns a token. Thus this endpoint can mutate the database on a login request.

### Delete a repository

`DashboardPage` -> `DeleteRepositoryDialog` -> `api/repositories.js` sends `DELETE /api/repositories/{repositoryId}`. `RepositoryController.deleteRepository()` calls `RepositoryService.deleteRepository()`, which uses `ResourceOwnershipService.requireOwnedRepository()` before deleting through `CodeRepositoryRepository`. PostgreSQL cascades deletion from `repositories` into jobs, source/index rows, conversations and messages through declared foreign keys. The API returns 200 with the standard success envelope and null data. The dashboard refreshes its repository list and removes the card. A foreign user's or missing repository is reported as not found by the ownership helper.

### Add and index a repository

`DashboardPage` → `AddRepositoryDialog` → `api/repositories.js` → `POST /api/repositories` → `RepositoryController` → `RepositoryService` validates GitHub URL, checks metadata/access and duplicates, then saves an owned `CodeRepository`. The dashboard can request indexing through `api/jobs.js` → `IndexingJobController` → `IndexingJobService`, which checks ownership/active job state, inserts a queued job and notifies. Python claims it, clones/discovers/parses/indexes/embeds, then stores terminal status. The dashboard job list refreshes and displays status/error.

### Browse source and class structure

`RepositoryExplorerPage` and `useRepositoryExplorer` call explorer APIs for structure/classes/details. `RepositoryExplorerController` delegates to `RepositoryExplorerService`, which verifies repository ownership and queries packages/files/classes/members/dependencies. File or class source requests go to `SourceCodeController` → `SourceCodeRetrievalService` → `source_file_contents` and line data. The page updates package tree, detail panel, and source viewer.

### View dependency graph

`DependencyGraphPage` fetches graph data using `api/graph.js` → `DependencyGraphController` → `DependencyGraphService`; query filters include dependency types, start class, direction, depth and node limit. The service ownership-checks and constructs bounded nodes/edges from class/dependency records. The page lays out nodes and renders them with `@xyflow/react`; selecting a node opens its inspector.

### Search code

`SemanticSearchPage` and `useSemanticSearch` submit the query via `api/search.js`. `SearchController`/`SearchService` check repository ownership and enqueue a job; `IndexingJobNotificationPublisher` wakes the worker. `SemanticSearchProcessor` embeds and retrieves chunks and stores result JSON on the job. The UI checks the job endpoint and displays matching source, score, file, lines and class context.

### Ask a question

`AiAssistantPage` and `useConversationChat` create/list conversations, load message history, and submit a question. `ConversationController`/`ConversationService` verify ownership, save the user message and enqueue a QA job transactionally. The worker retrieves relevant repository chunks, builds RAG context/prompt, calls Gemini, creates citations from chunk metadata, saves the assistant message, and marks the job done. `CitationList`, `ChatMessage` and `MarkdownRenderer` render the response. Job completion visibility is achieved through frontend reload/poll behavior; no server-sent events or websocket API is implemented in the inspected routes.

## 16. Errors, reliability, and security observations

### Implemented protections

* Bean validation on API request DTOs and bounded query parameters.
* BCrypt password storage; signed, expiring JWTs; stateless Spring security.
* Ownership checks on repository-scoped APIs and composite foreign keys that preserve repository consistency.
* GitHub URL validation/metadata handling and configurable connection/request timeouts.
* Repository size, file count, Java file size and clone duration bounds.
* PostgreSQL job durability, notification plus polling, leases/renewal/recovery, claim-token fencing and retry policy.
* Worker exception logging and bounded stored error text; source hashes and job/result constraints.
* CORS allow-list configuration; the security configuration rejects `*` as an allowed origin.

### Limits and risks visible from code

* Browser-stored bearer token has a larger exposure surface to successful same-origin script injection than an HttpOnly cookie. No refresh-token or server-side revocation mechanism is visible.
* Demo login is a public endpoint; it should only expose non-sensitive demo data and should be disabled or carefully controlled for any real deployment.
* Public Git clone and outbound GitHub/Gemini calls require network access. Repository cloning and parsing process untrusted content; resource bounds help, but sandboxing of `git`/parser is not shown. The indexing worker should not execute repository build scripts (none are invoked in the inspected pipeline).
* Vector table has no ANN index in checked-in migrations. Exact similarity ordering may grow expensive as indexed data grows.
* Dependency resolution is syntax-based and incomplete for classpaths, generated code, reflection, dynamic dispatch and compile-time semantics.
* Spring and Python share schema/job contracts but use different code paths; migration or payload changes need coordinated updates.
* A single database is a convenient source of truth but couples API, background, and vector workload capacity.
* No production secret-management, deployment hardening, rate limiting, audit trail, or observability dashboards are defined in the inspected infrastructure. Actuator is a dependency, but enabled/exposed endpoints are not established here.
* Assistant answers can be incorrect even with citations; retrieved passages and references are persisted, but model output remains generated text.

These are inspection findings, not claims that an exploit or outage has occurred.

## 17. Testing and quality assurance

The backend POM includes a Maven test-compile configuration but no test dependency is declared in the shown POM, and no `backend/src/test` tree was found. `frontend/package.json` defines `dev`, `build`, and `preview`, but no test or lint script. `ai-worker/requirements.txt` includes pytest, but no worker test files were found in the inspected source tree. A filename scan can miss tests elsewhere; no automated test suite was confirmed in the repository snapshot.

Documented build/run commands (not executed as part of this documentation task):

```text
Backend:  cd backend && ./mvnw spring-boot:run       (Windows: mvnw.cmd spring-boot:run)
Frontend: cd frontend && npm install && npm run dev
Worker:   cd ai-worker && python -m app.main
Database: docker compose -f infrastructure/docker/docker-compose.yml up -d
Frontend production build: cd frontend && npm run build
```

The project README and worker README describe local startup. The command order is PostgreSQL, backend migrations/API, frontend, then worker; the worker requires a valid `DATABASE_URL`, and QA requires LLM configuration. No test/build command was run for this documentation request, so no pass result is claimed. Recommended future verification includes parser fixtures for modern Java syntax and malformed files, database integration tests for claims/leases and repository isolation, API validation/auth ownership tests, worker retry/recovery tests, retrieval ranking tests, RAG citation tests, and frontend route/happy/error-state tests.

## 18. Infrastructure and local development

`infrastructure/docker/docker-compose.yml` runs one `pgvector/pgvector:pg16` container with a named persistent volume, maps the host loopback port (default 5433) to container 5432, runs a `pg_isready` health check, and mounts the pgvector extension init script read-only. Since the published host binding is `127.0.0.1`, the default Compose database is local-machine oriented. On first database initialization the script enables pgvector; changing initialization SQL does not rerun automatically on an existing persistent volume.

Spring defaults to a local Postgres URL and port 8080; Vite uses 5173; the worker connects to the same DB via `DATABASE_URL`. The API calls GitHub for metadata; the worker clones the repository and calls Gemini only for QA jobs. Setup instructions and required Python baseline are in `ai-worker/README.md`; root `.env.example` lists shared local configuration. The Compose file does not orchestrate app services or define container health dependencies for them.

**Production considerations (recommendations, not implemented deployment):** build immutable app images, use managed secrets and a production JWT key, place PostgreSQL behind restricted networking/TLS, configure backups and migrations, set resource limits and worker concurrency deliberately, expose only necessary actuator endpoints, protect against abuse/rate overload, and define a deployment/rollback strategy. No production host or CI/CD workflow was confirmed in the repository.

## 19. Performance, scaling, and trade-offs

* Indexing and LLM work are asynchronous, so API request latency is decoupled from cloning, embedding, and generation. The worker currently has a small database pool and the poller/dispatcher design should be examined for its actual parallelism before scaling replicas.
* Repository limits bound worst-case clone/discovery work, while embedding batches limit per-call inference memory. SentenceTransformer model load is cached across jobs, but cold start/model download and CPU/GPU availability affect startup and latency.
* PostgreSQL indexes support ownership, repository, job availability, and graph-oriented lookups. Vector retrieval has a repository/model B-tree index but no ANN index in the migrations; large vector collections may require query-plan review, partitioning, or an ANN index.
* Per-repository graph bounds (`maxDepth`, `maxNodes`) avoid unbounded graph responses. Search uses top-k and optional filters.
* PostgreSQL is both transactional application database and queue/vector store. This lowers system complexity at small scale but creates shared capacity and maintenance concerns.
* Potential future improvements include explicit worker concurrency controls, per-stage timings/metrics, incremental indexing by content hash/revision, ANN indexing after benchmarking, batch/streamed search output, and stronger failure/load integration tests. These are recommendations, not implemented behavior.

## 20. Master user journey

```mermaid
flowchart TB
  User[User registers/logs in] --> Web[React authenticated workspace]
  Web --> Add[Add public GitHub Java repository]
  Add --> API[Spring validates URL and stores repository]
  Web --> Queue[Request repository indexing]
  Queue --> Job[(PostgreSQL indexing_jobs)]
  Job --> Wake[NOTIFY + periodic worker polling]
  Wake --> Clone[Clone into temporary workspace]
  Clone --> Parse[Discover Java and parse Tree-sitter AST]
  Parse --> Resolve[Extract declarations, members and dependencies]
  Resolve --> Index[(PostgreSQL packages/classes/members/dependencies/source)]
  Parse --> Chunk[Create code chunks]
  Chunk --> Embed[SentenceTransformer embeddings]
  Embed --> Vectors[(pgvector code_embeddings)]
  Index --> Explore[Explorer and dependency graph APIs]
  Explore --> Browser[Package tree, source viewer, graph]
  Vectors --> Search[Semantic search job and ranked chunks]
  Browser --> Ask[Create conversation and ask question]
  Ask --> QA[question_answer job]
  QA --> Retrieve[Vector retrieval + bounded context]
  Retrieve --> Gemini[Gemini answer generation]
  Gemini --> Persist[Persist assistant message and citations]
  Persist --> Browser
  Search --> Browser
```

The API owns authentication, repository/conversation/job access and browser responses. The worker owns expensive repository/AI processing. PostgreSQL connects those responsibilities and stores both the structured Java index and the retrieval evidence used by search/QA.

## 21. Decisions and interview preparation

| Choice | Why it fits / alternatives | Trade-off and possible next step |
|---|---|---|
| PostgreSQL jobs + `LISTEN/NOTIFY` | Durable queue record with a lightweight wake-up signal; alternative is a dedicated broker | DB is shared operational dependency; broker may help at higher throughput. Notifications are not the work payload, and polling/recovery provide safety. |
| Separate Python worker | Python ecosystem for Tree-sitter bindings, embeddings and Gemini SDK; alternative is keep all work in Java | Cross-language schema and deployment coordination; formalize job payload versions and add integration contract tests. |
| Tree-sitter AST rather than compile | Can inspect source without installing/building each repository; alternative is javac/compiler APIs or language server | No full type/classpath semantics; improve symbol resolution incrementally and retain unresolved evidence. |
| Relational index plus source chunks/vectors | Enables browse/graph and semantic retrieval over the same repository model | Data duplication and consistency work; add incremental indexing and measured vector indexes as scale demands. |
| Local SentenceTransformer model | Reproducible same-model query/document vectors without hosted embedding calls | Model footprint, cold load, and hardware cost; benchmark alternatives and model migrations with versioned re-embedding. |
| RAG with Gemini | Ground answers in retrieved code and attach source references; alternative is search-only or other LLM provider | Retrieval misses and generation errors remain; evaluate citation correctness and provider error/usage behavior. |
| JWT stateless auth | Simple API auth without session store | Revocation/refresh and browser token exposure trade-offs; consider short-lived access tokens and secure refresh strategy if needed. |
| Flyway-owned schema | Explicit incremental relational schema evolution | Requires migration discipline across Java/Python; test fresh DB and upgrade paths. |

These are present-day architectural trade-offs; source files do not prove that the alternatives were formally compared at design time.

### Interview questions grounded in this implementation

1. Why does the worker use PostgreSQL `LISTEN/NOTIFY` and polling together? Which one is authoritative, and what failure does lease recovery handle?
2. How does the claim token prevent a stale worker from updating a job after its lease expires?
3. Walk through the exact lifecycle of a repository-index job, including transaction boundaries and workspace cleanup.
4. What information does Tree-sitter provide here, and why is dependency resolution not equivalent to compiling the Java project?
5. How are unresolved or external dependency targets represented in `class_dependencies`?
6. How do composite foreign keys and `ResourceOwnershipService` work together to keep repository data isolated?
7. How are chunks linked back to source files, classes, and line ranges so search results can be cited?
8. Why must query and document embeddings use the same model and dimension? Where is that contract checked?
9. What is stored in pgvector, and what is the likely performance effect of the migrations lacking an ANN index?
10. Trace one QA question from the browser to Gemini and back. Which parts are deterministic application logic and which part is generated?
11. How are citations constructed and what can they establish about the answer's correctness?
12. What happens when a Gemini call times out or returns a provider error? How does the job retry policy interact with this?
13. What can the user cancel, and why does cancellation not terminate an already processing job?
14. What are the security trade-offs of storing a bearer token in browser storage versus an HttpOnly cookie?
15. How would you add incremental re-indexing without leaving old class edges, chunks, or embeddings behind?
16. If traffic grows, which database and worker metrics would you measure before adding a broker or changing vector indexing?
17. How would you test the interaction between the API job insert/notification and the worker's claim/retry path?

## 22. Fast code navigation

| If investigating… | Start here |
|---|---|
| Registration/login/JWT | `AuthController`, `AuthService`, `SecurityConfig`, `JwtService`, `JwtAuthenticationFilter`, `AuthContext` |
| Add repository/GitHub access | `RepositoryController`, `RepositoryService`, `integration/github/*`, `CodeRepository` |
| Queue status/retry | `IndexingJobController`, `IndexingJobService`, `IndexingJobNotificationPublisher`, worker `database/jobs.py`, `lifecycle.py`, `leases.py`, `worker/poller.py` |
| Java parsing/resolution | `worker/indexing_pipeline.py`, `repository/discovery.py`, `parser/java_parser.py`, `analysis/*` |
| Explorer/source | explorer/source controllers, `RepositoryExplorerService`, `SourceCodeRetrievalService`, `database/source_contents.py` |
| Graph | `DependencyGraphController`, `DependencyGraphService`, graph DTOs, `DependencyGraphPage.jsx` |
| Semantic search | `SearchController`, `SearchService`, `worker/search_processor.py`, `retrieval/*`, `embeddings/generator.py` |
| Ask AI/citations | `ConversationService`, `worker/qa_processor.py`, `rag/{context,prompt,citations}.py`, `rag/gemini_client.py`, chat UI components |
| Schema and deployment | Flyway migration directory, `application.yml`, `.env.example`, `infrastructure/docker/*` |

## 23. Accuracy notes

* The checked-in worker README describes Python 3.12 or newer, but the repository requirements are version ranges rather than a complete lockfile; exact resolved dependency versions are not fixed by `requirements.txt`.
* The project contains no confirmed automated tests in the inspected test locations. Do not interpret this documentation as evidence that builds or tests passed.
* No private repository credentials, alternate SCM provider, streaming response, webhook, WebSocket, or production deployment should be assumed from this source snapshot.
* This document is a map to the implementation, not a substitute for reading the referenced DTOs and SQL when changing a contract.
