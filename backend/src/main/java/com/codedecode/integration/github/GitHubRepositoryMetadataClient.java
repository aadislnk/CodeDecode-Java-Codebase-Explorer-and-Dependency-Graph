package com.codedecode.integration.github;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.time.Duration;
import com.codedecode.exception.GitHubApiRateLimitException;
import com.codedecode.exception.GitHubApiUnavailableException;
import com.codedecode.exception.GitHubRepositoryNotAccessibleException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Component
public class GitHubRepositoryMetadataClient {

	private static final Logger LOGGER = LoggerFactory.getLogger(GitHubRepositoryMetadataClient.class);
	private static final String ACCEPT_HEADER = "application/vnd.github+json";
	private static final String API_VERSION_HEADER = "2022-11-28";
	private static final String USER_AGENT = "CodeDecode-Backend";

	private final HttpClient httpClient;
	private final ObjectMapper objectMapper;
	private final String apiBaseUrl;
	private final Duration requestTimeout;

	public GitHubRepositoryMetadataClient(
			ObjectMapper objectMapper,
			@Value("${app.github.api-base-url:https://api.github.com}") String apiBaseUrl,
			@Value("${app.github.connect-timeout-ms:5000}") long connectTimeoutMs,
			@Value("${app.github.request-timeout-ms:10000}") long requestTimeoutMs) {
		this.objectMapper = objectMapper;
		this.apiBaseUrl = stripTrailingSlashes(apiBaseUrl);
		this.requestTimeout = Duration.ofMillis(Math.max(requestTimeoutMs, 1000L));
		this.httpClient = HttpClient.newBuilder()
				.connectTimeout(Duration.ofMillis(Math.max(connectTimeoutMs, 1000L)))
				.followRedirects(HttpClient.Redirect.NORMAL)
				.build();
	}

	public GitHubRepositoryMetadata fetchPublicRepository(String fullName) {
		URI endpoint = URI.create(apiBaseUrl + "/repos/" + fullName);
		HttpRequest request = HttpRequest.newBuilder(endpoint)
				.GET()
				.timeout(requestTimeout)
				.header("Accept", ACCEPT_HEADER)
				.header("X-GitHub-Api-Version", API_VERSION_HEADER)
				.header("User-Agent", USER_AGENT)
				.build();

		HttpResponse<String> response;
		try {
			response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
		} catch (HttpTimeoutException exception) {
			LOGGER.warn("Timed out verifying GitHub repository {}", fullName);
			throw new GitHubApiUnavailableException();
		} catch (InterruptedException exception) {
			Thread.currentThread().interrupt();
			LOGGER.warn("Interrupted while verifying GitHub repository {}", fullName);
			throw new GitHubApiUnavailableException();
		} catch (IOException exception) {
			LOGGER.warn("I/O error verifying GitHub repository {}: {}", fullName, exception.getMessage());
			throw new GitHubApiUnavailableException();
		}

		int status = response.statusCode();
		if (status == 200) {
			return parseMetadata(fullName, response.body());
		}
		if (status == 429 || (status == 403 && isRateLimited(response))) {
			LOGGER.warn("GitHub API rate limit reached while verifying {}", fullName);
			throw new GitHubApiRateLimitException();
		}
		if (status == 404 || status == 403 || status == 401 || status == 451) {
			throw new GitHubRepositoryNotAccessibleException();
		}

		LOGGER.warn("Unexpected GitHub API status {} while verifying {}", status, fullName);
		throw new GitHubApiUnavailableException();
	}

	private GitHubRepositoryMetadata parseMetadata(String requestedFullName, String body) {
		try {
			JsonNode root = objectMapper.readTree(body);
			boolean isPrivate = root.path("private").asBoolean(false);
			String visibility = textOrNull(root, "visibility");
			if (isPrivate || "private".equalsIgnoreCase(visibility) || "internal".equalsIgnoreCase(visibility)) {
				throw new GitHubRepositoryNotAccessibleException();
			}

			String name = textOrNull(root, "name");
			String fullName = textOrNull(root, "full_name");
			String description = textOrNull(root, "description");
			String defaultBranch = textOrNull(root, "default_branch");
			String cloneUrl = textOrNull(root, "clone_url");

			if (!StringUtils.hasText(name) || !StringUtils.hasText(fullName) || !StringUtils.hasText(cloneUrl)) {
				LOGGER.warn("GitHub API response for {} omitted required repository fields", requestedFullName);
				throw new GitHubApiUnavailableException();
			}

			return new GitHubRepositoryMetadata(name, fullName, description, defaultBranch, cloneUrl);
		} catch (JacksonException exception) {
			LOGGER.warn("Failed to parse GitHub API metadata for {}", requestedFullName);
			throw new GitHubApiUnavailableException();
		}
	}

	private static boolean isRateLimited(HttpResponse<String> response) {
		String remainingRequests = response.headers().firstValue("X-RateLimit-Remaining").orElse(null);
		if ("0".equals(remainingRequests)) {
			return true;
		}
		return response.headers().firstValue("Retry-After").isPresent();
	}

	private static String textOrNull(JsonNode root, String fieldName) {
		JsonNode node = root.get(fieldName);
		if (node == null || node.isNull()) {
			return null;
		}
		String value = node.asText();
		return StringUtils.hasText(value) ? value : null;
	}

	private static String stripTrailingSlashes(String value) {
		String result = value == null ? "" : value.trim();
		while (result.endsWith("/") && result.length() > 1) {
			result = result.substring(0, result.length() - 1);
		}
		return result;
	}

	public record GitHubRepositoryMetadata(
			String name,
			String fullName,
			String description,
			String defaultBranch,
			String cloneUrl) {
	}
}
