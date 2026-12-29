package com.codedecode.entity;

import java.time.Instant;
import java.util.UUID;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.ForeignKey;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinColumns;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

@Entity
@Table(
	name = "conversations",
	uniqueConstraints = @UniqueConstraint(
		name = "uq_conversations_id_repository",
		columnNames = {"id", "repository_id"}
	)
)
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Conversation extends BaseEntity {

	public Conversation(UserEntity owner, UUID repositoryId, String title) {
		this.owner = owner;
		this.repositoryId = repositoryId;
		this.title = title;
	}

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "owner_user_id", nullable = false, foreignKey = @ForeignKey(name = "fk_conversations_owner"))
	private UserEntity owner;

	@Column(name = "repository_id", nullable = false)
	private UUID repositoryId;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumns(value = {
		@JoinColumn(name = "repository_id", referencedColumnName = "id", insertable = false, updatable = false),
		@JoinColumn(name = "owner_user_id", referencedColumnName = "owner_user_id", insertable = false, updatable = false)
	}, foreignKey = @ForeignKey(name = "fk_conversations_repository_owner"))
	private CodeRepository repository;

	@Column(name = "title", columnDefinition = "text")
	private String title;

	@CreationTimestamp
	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@UpdateTimestamp
	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;
}
