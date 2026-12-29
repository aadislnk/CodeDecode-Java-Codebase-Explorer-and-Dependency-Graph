package com.codedecode.entity;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.ForeignKey;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

@Entity
@Table(
	name = "messages",
	uniqueConstraints = {
		@UniqueConstraint(name = "uq_messages_conversation_index", columnNames = {"conversation_id", "message_index"}),
		@UniqueConstraint(name = "uq_messages_job", columnNames = {"job_id"})
	}
)
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Message extends BaseEntity {

	public Message(Conversation conversation, int messageIndex, MessageRole role, String content) {
		this.conversation = conversation;
		this.messageIndex = messageIndex;
		this.role = role;
		this.content = content;
	}

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "conversation_id", nullable = false, foreignKey = @ForeignKey(name = "fk_messages_conversation"))
	private Conversation conversation;

	@Column(name = "message_index", nullable = false)
	private int messageIndex;

	@Enumerated(EnumType.STRING)
	@Column(name = "role", nullable = false, columnDefinition = "text")
	private MessageRole role;

	@Column(name = "content", nullable = false, columnDefinition = "text")
	private String content;

	@JdbcTypeCode(SqlTypes.JSON)
	@Column(name = "citations", nullable = false, columnDefinition = "jsonb")
	private List<Object> citations = new ArrayList<>();

	@OneToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "job_id", foreignKey = @ForeignKey(name = "fk_messages_job"))
	private IndexingJob job;

	@CreationTimestamp
	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;
}
