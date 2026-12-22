import uuid
from collections.abc import Sequence
from dataclasses import dataclass
from typing import Any

from app.retrieval.vector_search import SimilarCodeChunk


@dataclass(frozen=True, slots=True)
class RagCitation:
    """Structured citation referencing an included code chunk."""

    index: int
    repository_id: uuid.UUID
    source_file_id: uuid.UUID
    code_chunk_id: uuid.UUID
    file_path: str
    start_line: int | None
    end_line: int | None
    chunk_type: str | None
    chunk_name: str | None
    class_id: uuid.UUID | None
    class_qualified_name: str | None
    class_simple_name: str | None
    class_kind: str | None
    similarity: float

    def to_dict(self) -> dict[str, Any]:
        """Serialize citation into a JSONB-compatible dictionary for messages.citations."""
        return {
            "index": self.index,
            "repositoryId": str(self.repository_id),
            "sourceFileId": str(self.source_file_id),
            "codeChunkId": str(self.code_chunk_id),
            "filePath": self.file_path,
            "startLine": self.start_line,
            "endLine": self.end_line,
            "chunkType": self.chunk_type,
            "chunkName": self.chunk_name,
            "classId": str(self.class_id) if self.class_id is not None else None,
            "classQualifiedName": self.class_qualified_name,
            "classSimpleName": self.class_simple_name,
            "classKind": self.class_kind,
            "similarity": round(self.similarity, 6),
        }


def build_citation(chunk: SimilarCodeChunk, *, index: int) -> RagCitation:
    """Create a RagCitation for a SimilarCodeChunk using its 1-based context index."""
    if index < 1:
        raise ValueError("Citation index must be greater than or equal to 1.")
    return RagCitation(
        index=index,
        repository_id=chunk.repository_id,
        source_file_id=chunk.source_file_id,
        code_chunk_id=chunk.code_chunk_id,
        file_path=chunk.file_path,
        start_line=chunk.start_line,
        end_line=chunk.end_line,
        chunk_type=chunk.chunk_type,
        chunk_name=chunk.chunk_name,
        class_id=chunk.class_id,
        class_qualified_name=chunk.class_qualified_name,
        class_simple_name=chunk.class_simple_name,
        class_kind=chunk.class_kind,
        similarity=chunk.similarity,
    )


def build_citations(chunks: Sequence[SimilarCodeChunk]) -> tuple[RagCitation, ...]:
    """Generate ordered RagCitation objects for a sequence of included chunks."""
    return tuple(build_citation(chunk, index=idx) for idx, chunk in enumerate(chunks, start=1))
