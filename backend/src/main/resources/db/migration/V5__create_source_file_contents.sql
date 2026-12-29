CREATE TABLE source_file_contents (
    source_file_id uuid PRIMARY KEY,
    repository_id uuid NOT NULL,
    content text NOT NULL,
    content_hash text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT fk_source_file_contents_source_file_repository
        FOREIGN KEY (source_file_id, repository_id)
        REFERENCES source_files (id, repository_id)
        ON DELETE CASCADE,
    CONSTRAINT ck_source_file_contents_hash_not_blank
        CHECK (btrim(content_hash) <> '')
);

CREATE INDEX idx_source_file_contents_repository
    ON source_file_contents (repository_id);
