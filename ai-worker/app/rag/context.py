import uuid
from collections.abc import Iterable
from dataclasses import dataclass

from app.config import settings
from app.rag.citations import RagCitation, build_citation
from app.retrieval.semantic_search import SemanticSearchResult
from app.retrieval.vector_search import SimilarCodeChunk

_BLOCK_SEPARATOR = "\n\n"


class ContextBuildError(RuntimeError):
    """Base error raised while building RAG context."""


class ContextValidationError(ContextBuildError):
    """Raised when context builder configuration or input chunks are invalid."""


@dataclass(frozen=True, slots=True)
class ContextChunkEntry:
    """Single formatted code chunk paired with its matching citation."""

    index: int
    chunk: SimilarCodeChunk
    formatted_block: str
    citation: RagCitation


@dataclass(frozen=True, slots=True)
class BuiltRagContext:
    """Final token/character-budgeted RAG context and matching citations."""

    formatted_context: str
    included_chunks: tuple[SimilarCodeChunk, ...]
    citations: tuple[RagCitation, ...]
    entries: tuple[ContextChunkEntry, ...]
    total_chars: int
    dropped_count: int


def _format_line_range(start_line: int | None, end_line: int | None) -> str:
    if start_line is not None and end_line is not None:
        return f"{start_line}-{end_line}"
    if start_line is not None:
        return str(start_line)
    return "unknown"


def format_chunk_block(chunk: SimilarCodeChunk, *, index: int) -> str:
    """Format a SimilarCodeChunk into a numbered source snippet block."""
    if index < 1:
        raise ContextValidationError("Source index must be greater than or equal to 1.")

    header_parts = [
        f"[{index}] File: {chunk.file_path}",
        f"Lines: {_format_line_range(chunk.start_line, chunk.end_line)}",
    ]
    if chunk.chunk_name and chunk.chunk_type:
        header_parts.append(f"Symbol: {chunk.chunk_name} ({chunk.chunk_type})")
    elif chunk.chunk_name:
        header_parts.append(f"Symbol: {chunk.chunk_name}")
    elif chunk.chunk_type:
        header_parts.append(f"Type: {chunk.chunk_type}")

    if chunk.class_qualified_name:
        header_parts.append(f"Class: {chunk.class_qualified_name}")

    header = " | ".join(header_parts)
    body = chunk.content.strip("\n")
    return f"{header}\n```java\n{body}\n```"


class ContextBuilder:
    """Deduplicates, prioritizes, and formats retrieved code chunks within a character budget."""

    def __init__(self, *, max_context_chars: int = settings.RAG_MAX_CONTEXT_CHARS) -> None:
        if max_context_chars <= 0:
            raise ContextValidationError("max_context_chars must be greater than zero.")
        self._max_context_chars = max_context_chars

    @property
    def max_context_chars(self) -> int:
        """Return the maximum formatted context size in characters."""
        return self._max_context_chars

    def build(
        self,
        source: SemanticSearchResult | Iterable[SimilarCodeChunk],
    ) -> BuiltRagContext:
        """Build deduplicated, similarity-prioritized context and matching citations."""
        raw_chunks = source.results if isinstance(source, SemanticSearchResult) else source

        best_by_chunk_id: dict[uuid.UUID, SimilarCodeChunk] = {}
        for chunk in raw_chunks:
            if not isinstance(chunk.content, str) or not chunk.content.strip():
                continue
            existing = best_by_chunk_id.get(chunk.code_chunk_id)
            if existing is None or chunk.similarity > existing.similarity:
                best_by_chunk_id[chunk.code_chunk_id] = chunk

        prioritized = sorted(
            best_by_chunk_id.values(),
            key=lambda item: (-item.similarity, item.file_path, item.start_line or 0),
        )

        entries: list[ContextChunkEntry] = []
        blocks: list[str] = []
        total_chars = 0
        dropped_count = 0

        for chunk in prioritized:
            next_index = len(entries) + 1
            block = format_chunk_block(chunk, index=next_index)
            added_len = len(block) + (len(_BLOCK_SEPARATOR) if blocks else 0)
            if total_chars + added_len > self._max_context_chars:
                dropped_count += 1
                continue

            citation = build_citation(chunk, index=next_index)
            entries.append(
                ContextChunkEntry(
                    index=next_index,
                    chunk=chunk,
                    formatted_block=block,
                    citation=citation,
                )
            )
            blocks.append(block)
            total_chars += added_len

        formatted_context = _BLOCK_SEPARATOR.join(blocks)
        return BuiltRagContext(
            formatted_context=formatted_context,
            included_chunks=tuple(entry.chunk for entry in entries),
            citations=tuple(entry.citation for entry in entries),
            entries=tuple(entries),
            total_chars=len(formatted_context),
            dropped_count=dropped_count,
        )
