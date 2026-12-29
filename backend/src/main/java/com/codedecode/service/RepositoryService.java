package com.codedecode.service;

import java.util.List;
import java.util.UUID;
import com.codedecode.dto.repository.AddRepositoryRequest;
import com.codedecode.dto.repository.RepositoryResponse;
import com.codedecode.entity.CodeRepository;
import com.codedecode.exception.DuplicateRepositoryException;
import com.codedecode.exception.InvalidGitHubRepositoryUrlException;
import com.codedecode.integration.github.GitHubRepositoryMetadataClient;
import com.codedecode.integration.github.GitHubRepositoryMetadataClient.GitHubRepositoryMetadata;
import com.codedecode.integration.github.GitHubRepositoryUrlValidator;
import com.codedecode.integration.github.GitHubRepositoryUrlValidator.GitHubRepositoryReference;
import com.codedecode.repository.CodeRepositoryRepository;
import com.codedecode.repository.UserRepository;
import com.codedecode.security.CurrentUserService;
import org.hibernate.exception.ConstraintViolationException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RepositoryService {

	private static final String REPOSITORY_UNIQUE_CONSTRAINT = "uq_repositories_owner_full_name";

	private final CodeRepositoryRepository codeRepositoryRepository;
	private final UserRepository userRepository;
	private final CurrentUserService currentUserService;
	private final ResourceOwnershipService resourceOwnershipService;
	private final GitHubRepositoryUrlValidator repositoryUrlValidator;
	private final GitHubRepositoryMetadataClient githubMetadataClient;

	public RepositoryService(
			CodeRepositoryRepository codeRepositoryRepository,
			UserRepository userRepository,
			CurrentUserService currentUserService,
			ResourceOwnershipService resourceOwnershipService,
			GitHubRepositoryUrlValidator repositoryUrlValidator,
			GitHubRepositoryMetadataClient githubMetadataClient) {
		this.codeRepositoryRepository = codeRepositoryRepository;
		this.userRepository = userRepository;
		this.currentUserService = currentUserService;
		this.resourceOwnershipService = resourceOwnershipService;
		this.repositoryUrlValidator = repositoryUrlValidator;
		this.githubMetadataClient = githubMetadataClient;
	}

	@Transactional
	public RepositoryResponse addRepository(AddRepositoryRequest request) {
		if (request == null) {
			throw new InvalidGitHubRepositoryUrlException();
		}
		GitHubRepositoryReference reference =
				repositoryUrlValidator.parseAndNormalize(request.repositoryUrl());
		UUID ownerId = currentUserService.getCurrentUserId();
		if (codeRepositoryRepository.findByOwner_IdAndFullNameIgnoreCase(ownerId, reference.fullName()).isPresent()) {
			throw new DuplicateRepositoryException();
		}

		GitHubRepositoryMetadata metadata =
				githubMetadataClient.fetchPublicRepository(reference.fullName());

		CodeRepository repository = new CodeRepository(
				userRepository.getReferenceById(ownerId),
				reference.name(),
				reference.fullName(),
				reference.cloneUrl());
		repository.setDefaultBranch(metadata.defaultBranch());
		try {
			return RepositoryResponse.from(codeRepositoryRepository.saveAndFlush(repository));
		} catch (DataIntegrityViolationException exception) {
			if (isRepositoryUniqueViolation(exception)) {
				throw new DuplicateRepositoryException();
			}
			throw exception;
		}
	}

	@Transactional(readOnly = true)
	public List<RepositoryResponse> listRepositories() {
		UUID ownerId = currentUserService.getCurrentUserId();
		return codeRepositoryRepository.findByOwner_IdOrderByCreatedAtDesc(ownerId).stream()
				.map(RepositoryResponse::from)
				.toList();
	}

	@Transactional(readOnly = true)
	public RepositoryResponse getRepository(UUID repositoryId) {
		return RepositoryResponse.from(resourceOwnershipService.requireOwnedRepository(repositoryId));
	}

	@Transactional
	public void deleteRepository(UUID repositoryId) {
		CodeRepository repository = resourceOwnershipService.requireOwnedRepository(repositoryId);
		codeRepositoryRepository.delete(repository);
	}

	private static boolean isRepositoryUniqueViolation(Throwable exception) {
		for (Throwable cause = exception; cause != null; cause = cause.getCause()) {
			if (cause instanceof ConstraintViolationException) {
				ConstraintViolationException violation = (ConstraintViolationException) cause;
				if (REPOSITORY_UNIQUE_CONSTRAINT.equals(violation.getConstraintName())) {
					return true;
				}
			}
		}
		return false;
	}
}
