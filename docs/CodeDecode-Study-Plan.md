# CodeDecode End-to-End Study Roadmap

Follow phases in order. For each flow, read the files from top to bottom; later phases rely on data created by earlier ones.

## Phase 1 — Shared runtime, navigation, and request foundations

**Flow:** Browser entry → route/layout → API client → Spring security/request handling → PostgreSQL runtime.

1. `README.md`
2. `frontend/src/main.jsx` → `frontend/src/App.jsx`
3. `frontend/src/layouts/DashboardLayout.jsx` → `frontend/src/components/layout/Sidebar.jsx`
4. `frontend/src/api/client.js` → `frontend/vite.config.js`
5. `backend/src/main/java/com/codedecode/CodeDecodeApplication.java` → `backend/src/main/resources/application.yml`
6. `backend/src/main/java/com/codedecode/config/SecurityConfig.java`
7. `backend/src/main/java/com/codedecode/security/JwtAuthenticationFilter.java` → `backend/src/main/java/com/codedecode/security/JwtService.java` → `backend/src/main/java/com/codedecode/security/CurrentUserService.java`
8. `backend/src/main/java/com/codedecode/service/ResourceOwnershipService.java`
9. `backend/src/main/java/com/codedecode/dto/ApiResponse.java` → `backend/src/main/java/com/codedecode/dto/ApiError.java` → `backend/src/main/java/com/codedecode/exception/GlobalExceptionHandler.java`
10. `infrastructure/docker/docker-compose.yml` → `infrastructure/docker/init/001-enable-pgvector.sql`

**Endpoints:** None in isolation; this phase covers shared handling for the feature endpoints below.

**Database:** Local PostgreSQL/pgvector runtime only; schema migrations are studied with the features that use them.

**Complete:**
- [ ] Trace a browser route through `App.jsx` and the protected layout.
- [ ] Explain how `api/client.js` sends auth and unwraps success/error responses.
- [ ] Locate where Spring authenticates the request and checks resource ownership.

## Phase 2 — Registration, login, and demo access

**User flow:** Login/register form → auth context → auth API → controller/service → user row and JWT → persisted browser session.

1. `frontend/src/pages/RegisterPage.jsx` → `frontend/src/pages/LoginPage.jsx` → `frontend/src/layouts/AuthLayout.jsx`
2. `frontend/src/components/common/FormField.jsx` → `frontend/src/utils/validation.js`
3. `frontend/src/context/AuthContext.jsx` → `frontend/src/hooks/useAuth.js` → `frontend/src/utils/storage.js`
4. `frontend/src/api/auth.js` → `frontend/src/api/client.js`
5. `backend/src/main/java/com/codedecode/controller/AuthController.java`
6. `backend/src/main/java/com/codedecode/dto/auth/RegisterRequest.java` → `backend/src/main/java/com/codedecode/dto/auth/LoginRequest.java` → `backend/src/main/java/com/codedecode/dto/auth/AuthResponse.java`
7. `backend/src/main/java/com/codedecode/service/AuthService.java` → `backend/src/main/java/com/codedecode/repository/UserRepository.java` → `backend/src/main/java/com/codedecode/entity/UserEntity.java`
8. `backend/src/main/java/com/codedecode/security/CustomUserDetailsService.java` → `backend/src/main/java/com/codedecode/security/AuthenticatedUserPrincipal.java` → `backend/src/main/java/com/codedecode/security/JwtService.java`
9. `backend/src/main/resources/db/migration/V1__create_users_repositories_and_indexing_jobs.sql` → `backend/src/main/resources/db/migration/V4__add_password_hash_to_users.sql`

**Endpoints:** `POST /api/auth/register`; `POST /api/auth/login`; `POST /api/auth/demo` (public).

**Database:** `users`; demo login can also create its sample `repositories` row (V1).

**Complete:**
- [ ] Trace registration and password hashing through JWT response to browser storage.
- [ ] Trace login failure handling and successful route access.
- [ ] Locate the demo account and sample repository behavior.

## Phase 3 — Repository dashboard and job controls

**User flow:** Add/list/open/delete a repository; queue indexing; monitor, cancel, or retry an indexing job.

1. `frontend/src/pages/DashboardPage.jsx` → `frontend/src/hooks/useDashboardRepositories.js`
2. `frontend/src/components/dashboard/AddRepositoryDialog.jsx` → `frontend/src/components/dashboard/RepositoryList.jsx` → `frontend/src/components/dashboard/RepositoryCard.jsx` → `frontend/src/components/dashboard/DeleteRepositoryDialog.jsx`
3. `frontend/src/components/dashboard/IndexingJobList.jsx` → `frontend/src/components/dashboard/IndexingStatusBadge.jsx`
4. `frontend/src/api/repositories.js` → `frontend/src/api/jobs.js`
5. `backend/src/main/java/com/codedecode/controller/RepositoryController.java` → `backend/src/main/java/com/codedecode/service/RepositoryService.java`
6. `backend/src/main/java/com/codedecode/integration/github/GitHubRepositoryUrlValidator.java` → `backend/src/main/java/com/codedecode/integration/github/GitHubRepositoryMetadataClient.java`
7. `backend/src/main/java/com/codedecode/controller/IndexingJobController.java` → `backend/src/main/java/com/codedecode/service/IndexingJobService.java`
8. `backend/src/main/java/com/codedecode/integration/postgres/IndexingJobNotificationPublisher.java` → `backend/src/main/java/com/codedecode/repository/CodeRepositoryRepository.java` → `backend/src/main/java/com/codedecode/repository/IndexingJobRepository.java`
9. `backend/src/main/java/com/codedecode/entity/CodeRepository.java` → `backend/src/main/java/com/codedecode/entity/IndexingJob.java` → `backend/src/main/java/com/codedecode/entity/IndexingJobStatus.java` → `backend/src/main/java/com/codedecode/entity/IndexingJobType.java`
10. `backend/src/main/resources/db/migration/V1__create_users_repositories_and_indexing_jobs.sql`

**Endpoints:** `POST /api/repositories`; `GET /api/repositories`; `DELETE /api/repositories/{repositoryId}`; `POST /api/repositories/{repositoryId}/jobs`; `GET /api/repositories/{repositoryId}/jobs`; `GET /api/jobs/{jobId}`; `POST /api/jobs/{jobId}/cancel`; `POST /api/jobs/{jobId}/retry`.

**Database:** `users`, `repositories`, `indexing_jobs` (V1).

**Complete:**
- [ ] Follow add-repository validation and GitHub metadata lookup into persistence.
- [ ] Follow the optional initial-index action from dashboard through job creation.
- [ ] Explain job polling in the dashboard and which job states support cancel/retry.
- [ ] Trace repository deletion through the schema cascades.

## Phase 4 — Worker queue and Java repository indexing

**User flow:** Queued `repository_index` job → worker claim → clone and parse Java → persist explorer/graph data → create chunks and embeddings → terminal job state.

1. `ai-worker/app/main.py` → `ai-worker/app/config/settings.py` → `ai-worker/app/worker/__init__.py`
2. `ai-worker/app/worker/poller.py` → `ai-worker/app/worker/dispatcher.py` → `ai-worker/app/worker/processor.py`
3. `ai-worker/app/database/connection.py` → `ai-worker/app/database/listener.py` → `ai-worker/app/database/jobs.py` → `ai-worker/app/database/leases.py` → `ai-worker/app/database/lifecycle.py`
4. `ai-worker/app/worker/indexing_pipeline.py`
5. `ai-worker/app/repository/workspace.py` → `ai-worker/app/repository/cloner.py` → `ai-worker/app/repository/discovery.py`
6. `ai-worker/app/parser/source_parser.py` → `ai-worker/app/parser/java_parser.py` → `ai-worker/app/parser/locations.py` → `ai-worker/app/parser/errors.py`
7. `ai-worker/app/analysis/pipeline.py` → `ai-worker/app/analysis/package_imports.py` → `ai-worker/app/analysis/type_declarations.py` → `ai-worker/app/analysis/members.py` → `ai-worker/app/analysis/dependencies.py` → `ai-worker/app/analysis/dependency_resolver.py`
8. `ai-worker/app/database/repositories.py` → `ai-worker/app/database/java_index.py` → `ai-worker/app/database/dependency_resolution.py` → `ai-worker/app/database/source_contents.py`
9. `ai-worker/app/chunking/java_chunker.py` → `ai-worker/app/embeddings/generator.py` → `ai-worker/app/database/code_chunks.py` → `ai-worker/app/database/code_embeddings.py`
10. `backend/src/main/resources/db/migration/V2__create_repository_source_and_java_index.sql` → `backend/src/main/resources/db/migration/V5__create_source_file_contents.sql`

**Endpoints:** Job creation and monitoring from Phase 3: `POST /api/repositories/{repositoryId}/jobs`; `GET /api/repositories/{repositoryId}/jobs`; `GET /api/jobs/{jobId}`.

**Database:** `repositories`, `indexing_jobs` (V1); `source_files`, `java_packages`, `classes`, `class_members`, `class_dependencies`, `code_chunks`, `code_embeddings` (V2); `source_file_contents` (V5).

**Complete:**
- [ ] Trace notification wake-up and periodic polling to an atomic job claim.
- [ ] Follow one Java file from discovery through AST extraction and dependency resolution.
- [ ] Locate the database writes and understand how chunks retain file/class/line references.
- [ ] Explain retry/lease handling and workspace cleanup on failure or completion.

## Phase 5 — Repository explorer and source viewing

**User flow:** Open a repository → load package/file structure → select a class or file → load details/source → render highlighted code.

1. `frontend/src/pages/RepositoryExplorerPage.jsx` → `frontend/src/hooks/useRepositoryExplorer.js`
2. `frontend/src/components/explorer/PackageFileTree.jsx` → `frontend/src/components/explorer/ClassDetailPanel.jsx` → `frontend/src/components/explorer/SourceCodeViewer.jsx` → `frontend/src/components/explorer/RepositoryWorkspaceHeader.jsx`
3. `frontend/src/api/explorer.js` → `frontend/src/api/repositories.js` → `frontend/src/utils/javaHighlight.js`
4. `backend/src/main/java/com/codedecode/controller/explorer/RepositoryExplorerController.java` → `backend/src/main/java/com/codedecode/service/RepositoryExplorerService.java`
5. `backend/src/main/java/com/codedecode/controller/source/SourceCodeController.java` → `backend/src/main/java/com/codedecode/service/SourceCodeRetrievalService.java`
6. `backend/src/main/java/com/codedecode/repository/JavaPackageRepository.java` → `backend/src/main/java/com/codedecode/repository/SourceFileRepository.java` → `backend/src/main/java/com/codedecode/repository/CodeClassRepository.java` → `backend/src/main/java/com/codedecode/repository/ClassMemberRepository.java` → `backend/src/main/java/com/codedecode/repository/ClassDependencyRepository.java` → `backend/src/main/java/com/codedecode/repository/SourceFileContentRepository.java`
7. `backend/src/main/java/com/codedecode/dto/explorer/RepositoryStructureResponse.java` → `backend/src/main/java/com/codedecode/dto/explorer/ClassDetailResponse.java` → `backend/src/main/java/com/codedecode/dto/source/FileSourceResponse.java` → `backend/src/main/java/com/codedecode/dto/source/ClassSourceResponse.java`
8. `backend/src/main/resources/db/migration/V2__create_repository_source_and_java_index.sql` → `backend/src/main/resources/db/migration/V5__create_source_file_contents.sql`

**Endpoints:** `GET /api/repositories/{repositoryId}`; `GET /api/repositories/{repositoryId}/structure`; `GET /api/repositories/{repositoryId}/classes/{classId}`; `GET /api/repositories/{repositoryId}/files/{fileId}/source`; `GET /api/repositories/{repositoryId}/classes/{classId}/source`.

**Database:** `repositories`, `java_packages`, `source_files`, `classes`, `class_members`, `class_dependencies` (V2); `source_file_contents` (V5).

**Complete:**
- [ ] Trace tree selection to structure/class/source API calls and component state.
- [ ] Follow ownership checks and repository-scoped queries.
- [ ] Explain how line ranges map from stored source into the viewer.

## Phase 6 — Dependency graph

**User flow:** Choose graph filters/start class → load classes and dependency graph → compute layout → render/select a class node.

1. `frontend/src/pages/DependencyGraphPage.jsx`
2. `frontend/src/components/graph/GraphControlsBar.jsx` → `frontend/src/components/graph/ClassGraphNode.jsx` → `frontend/src/components/graph/GraphInspectorPanel.jsx` → `frontend/src/components/graph/GraphErrorBoundary.jsx`
3. `frontend/src/api/explorer.js` → `frontend/src/api/graph.js` → `frontend/src/api/repositories.js` → `frontend/src/utils/graphLayout.js`
4. `backend/src/main/java/com/codedecode/controller/graph/DependencyGraphController.java` → `backend/src/main/java/com/codedecode/service/DependencyGraphService.java`
5. `backend/src/main/java/com/codedecode/repository/CodeClassRepository.java` → `backend/src/main/java/com/codedecode/repository/ClassDependencyRepository.java`
6. `backend/src/main/java/com/codedecode/dto/graph/DependencyGraphResponse.java` → `backend/src/main/java/com/codedecode/dto/graph/DependencyGraphNodeResponse.java` → `backend/src/main/java/com/codedecode/dto/graph/DependencyGraphEdgeResponse.java` → `backend/src/main/java/com/codedecode/dto/graph/DependencyDirection.java`
7. `backend/src/main/java/com/codedecode/entity/ClassDependency.java` → `backend/src/main/java/com/codedecode/entity/ClassDependencyKind.java` → `backend/src/main/resources/db/migration/V2__create_repository_source_and_java_index.sql`

**Endpoints:** `GET /api/repositories/{repositoryId}`; `GET /api/repositories/{repositoryId}/classes` (start-class options); `GET /api/repositories/{repositoryId}/classes/{classId}` (selected node details); `GET /api/repositories/{repositoryId}/dependency-graph`.

**Database:** `repositories` (V1); `classes`, `class_dependencies` (V2).

**Complete:**
- [ ] Trace graph controls through query parameters to bounded graph construction.
- [ ] Explain resolved versus unresolved dependencies and direction/depth/node filters.
- [ ] Follow node selection into class details/source navigation.

## Phase 7 — Semantic code search

**User flow:** Enter query/filters → enqueue search → worker embeds query and searches repository vectors → store ranked result → poll and render result cards.

1. `frontend/src/pages/SemanticSearchPage.jsx` → `frontend/src/hooks/useSemanticSearch.js`
2. `frontend/src/components/search/SearchFiltersForm.jsx` → `frontend/src/components/search/SearchResultCard.jsx`
3. `frontend/src/api/search.js` → `frontend/src/api/explorer.js` → `frontend/src/api/repositories.js` → `frontend/src/api/client.js`
4. `backend/src/main/java/com/codedecode/controller/SearchController.java` → `backend/src/main/java/com/codedecode/service/SearchService.java` → `backend/src/main/java/com/codedecode/repository/IndexingJobRepository.java` → `backend/src/main/java/com/codedecode/dto/search/SemanticSearchRequest.java` → `backend/src/main/java/com/codedecode/dto/search/SemanticSearchJobResponse.java`
5. `ai-worker/app/worker/search_processor.py` → `ai-worker/app/retrieval/semantic_search.py` → `ai-worker/app/retrieval/vector_search.py`
6. `ai-worker/app/embeddings/generator.py` → `ai-worker/app/database/code_embeddings.py` → `ai-worker/app/database/code_chunks.py`
7. `backend/src/main/resources/db/migration/V2__create_repository_source_and_java_index.sql` → `backend/src/main/resources/db/migration/V6__add_semantic_search_to_indexing_jobs.sql`

**Endpoints:** `GET /api/repositories/{repositoryId}`; `GET /api/repositories/{repositoryId}/structure`; `POST /api/repositories/{repositoryId}/search`; `GET /api/repositories/{repositoryId}/search/{searchId}`.

**Database:** `indexing_jobs` and JSON result (V1, V6); `source_files`, `classes`, `code_chunks`, `code_embeddings` (V2). Search depends on a completed Phase 4 index.

**Complete:**
- [ ] Follow validated query fields into a `semantic_search` job and result polling.
- [ ] Trace query embedding, repository/filter constraints, vector ranking, and result serialization.
- [ ] Connect result file/class/line metadata to explorer navigation.

## Phase 8 — AI assistant, RAG, and citations

**User flow:** Create/select conversation → submit question → persist user message and queue QA job → retrieve code/context → call Gemini → save assistant message/citations → poll and render.

1. `frontend/src/pages/AiAssistantPage.jsx` → `frontend/src/hooks/useConversationChat.js`
2. `frontend/src/components/chat/ConversationSidebar.jsx` → `frontend/src/components/chat/ChatInput.jsx` → `frontend/src/components/chat/ChatMessage.jsx` → `frontend/src/components/chat/CitationList.jsx` → `frontend/src/components/chat/MarkdownRenderer.jsx`
3. `frontend/src/api/conversations.js` → `frontend/src/api/jobs.js` → `frontend/src/api/repositories.js`
4. `backend/src/main/java/com/codedecode/controller/ConversationController.java` → `backend/src/main/java/com/codedecode/service/ConversationService.java`
5. `backend/src/main/java/com/codedecode/repository/ConversationRepository.java` → `backend/src/main/java/com/codedecode/repository/MessageRepository.java` → `backend/src/main/java/com/codedecode/dto/conversation/SubmitQuestionRequest.java` → `backend/src/main/java/com/codedecode/dto/conversation/SubmitQuestionResponse.java` → `backend/src/main/java/com/codedecode/entity/Conversation.java` → `backend/src/main/java/com/codedecode/entity/Message.java`
6. `ai-worker/app/worker/qa_processor.py` → `ai-worker/app/retrieval/semantic_search.py` → `ai-worker/app/retrieval/vector_search.py`
7. `ai-worker/app/config/settings.py` → `ai-worker/app/rag/context.py` → `ai-worker/app/rag/prompt.py` → `ai-worker/app/rag/citations.py` → `ai-worker/app/rag/llm_client.py` → `ai-worker/app/rag/gemini_client.py`
8. `ai-worker/app/database/conversations.py` → `ai-worker/app/database/lifecycle.py`
9. `backend/src/main/resources/db/migration/V1__create_users_repositories_and_indexing_jobs.sql` → `backend/src/main/resources/db/migration/V2__create_repository_source_and_java_index.sql` → `backend/src/main/resources/db/migration/V3__create_conversations_and_messages.sql` → `backend/src/main/resources/db/migration/V6__add_semantic_search_to_indexing_jobs.sql`

**Endpoints:** `GET /api/repositories/{repositoryId}`; `POST /api/repositories/{repositoryId}/conversations`; `GET /api/repositories/{repositoryId}/conversations`; `GET /api/conversations/{conversationId}`; `POST /api/conversations/{conversationId}/messages`; `GET /api/jobs/{jobId}`; `POST /api/jobs/{jobId}/retry`.

**Database:** `conversations`, `messages` (V3); `indexing_jobs` (V1, V6); retrieved `source_files`, `code_chunks`, `code_embeddings` (V2). QA depends on Phase 4 indexing and Phase 7 retrieval.

**Complete:**
- [ ] Trace message ordering and transactional QA job creation.
- [ ] Follow retrieved chunks through bounded context and prompt construction to Gemini.
- [ ] Explain how citations persist and open the corresponding source in the explorer.
- [ ] Trace job polling, failure display, and retry from the chat UI.

## Phase 9 — End-to-end architecture revision

Revisit one full happy path and one failure path across the phases.

- [ ] Registration/login: React form → auth context/API → Spring auth/security → `users` → stored JWT.
- [ ] Indexing: dashboard → job API/notification → worker claim → clone/parse/index/embed → PostgreSQL → refreshed dashboard state.
- [ ] Explorer/graph: indexed rows → ownership-scoped REST query → DTO → selected source or graph node rendered in React.
- [ ] Semantic search: query → queued job → query vector → pgvector results → polled result card.
- [ ] AI answer: conversation/message → QA job → retrieval/context → Gemini → persisted answer/citations → source navigation.
- [ ] Failure/recovery: API validation/ownership error, worker retry/lease expiry, failed job retry, and UI error state.
- [ ] Confirm each endpoint, table, and worker stage in this plan by opening the implementation named above.
