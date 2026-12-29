CREATE TABLE conversations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_user_id uuid NOT NULL,
    repository_id uuid NOT NULL,
    title text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT fk_conversations_owner
        FOREIGN KEY (owner_user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_conversations_repository_owner
        FOREIGN KEY (repository_id, owner_user_id)
        REFERENCES repositories (id, owner_user_id) ON DELETE CASCADE,
    CONSTRAINT uq_conversations_id_repository UNIQUE (id, repository_id)
);

CREATE INDEX idx_conversations_owner_updated
    ON conversations (owner_user_id, updated_at DESC);

CREATE TABLE messages (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id uuid NOT NULL,
    message_index integer NOT NULL,
    role text NOT NULL,
    content text NOT NULL,
    citations jsonb NOT NULL DEFAULT '[]'::jsonb,
    job_id uuid,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT fk_messages_conversation
        FOREIGN KEY (conversation_id) REFERENCES conversations (id) ON DELETE CASCADE,
    CONSTRAINT fk_messages_job
        FOREIGN KEY (job_id) REFERENCES indexing_jobs (id) ON DELETE SET NULL,
    CONSTRAINT uq_messages_conversation_index
        UNIQUE (conversation_id, message_index),
    CONSTRAINT uq_messages_job UNIQUE (job_id),
    CONSTRAINT ck_messages_index_nonnegative CHECK (message_index >= 0),
    CONSTRAINT ck_messages_role CHECK (role IN ('user', 'assistant', 'system')),
    CONSTRAINT ck_messages_content_not_blank CHECK (btrim(content) <> ''),
    CONSTRAINT ck_messages_citations_array CHECK (jsonb_typeof(citations) = 'array'),
    CONSTRAINT ck_messages_job_assistant
        CHECK (job_id IS NULL OR role = 'assistant')
);

CREATE INDEX idx_messages_conversation_created
    ON messages (conversation_id, created_at, message_index);
