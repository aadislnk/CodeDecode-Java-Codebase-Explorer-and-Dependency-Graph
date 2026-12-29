package com.codedecode.exception;

import java.util.ArrayList;
import java.util.List;
import jakarta.validation.ConstraintViolationException;
import com.codedecode.dto.ApiError;
import com.codedecode.dto.ApiResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.MethodParameter;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationCredentialsNotFoundException;
import org.springframework.context.MessageSourceResolvable;
import org.springframework.util.StringUtils;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.validation.method.ParameterValidationResult;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.servlet.NoHandlerFoundException;
import org.springframework.web.servlet.resource.NoResourceFoundException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class GlobalExceptionHandler {

	private static final Logger LOGGER = LoggerFactory.getLogger(GlobalExceptionHandler.class);

	@ExceptionHandler(AuthenticationCredentialsNotFoundException.class)
	public ResponseEntity<ApiResponse<Void>> handleMissingAuthentication(
			AuthenticationCredentialsNotFoundException exception) {
		String message = "Authentication is required.";
		return failure(
				HttpStatus.UNAUTHORIZED,
				message,
				List.of(new ApiError("AUTHENTICATION_REQUIRED", null, message)));
	}

	@ExceptionHandler(EmailAlreadyRegisteredException.class)
	public ResponseEntity<ApiResponse<Void>> handleEmailAlreadyRegistered(
			EmailAlreadyRegisteredException exception) {
		return failure(
				HttpStatus.CONFLICT,
				exception.getMessage(),
				List.of(new ApiError("EMAIL_ALREADY_REGISTERED", "email", exception.getMessage())));
	}

	@ExceptionHandler(DuplicateRepositoryException.class)
	public ResponseEntity<ApiResponse<Void>> handleDuplicateRepository(DuplicateRepositoryException exception) {
		return failure(
				HttpStatus.CONFLICT,
				exception.getMessage(),
				List.of(new ApiError("DUPLICATE_REPOSITORY", "repositoryUrl", exception.getMessage())));
	}

	@ExceptionHandler(InvalidGitHubRepositoryUrlException.class)
	public ResponseEntity<ApiResponse<Void>> handleInvalidGitHubRepositoryUrl(
			InvalidGitHubRepositoryUrlException exception) {
		return failure(
				HttpStatus.BAD_REQUEST,
				exception.getMessage(),
				List.of(new ApiError("INVALID_GITHUB_REPOSITORY_URL", "repositoryUrl", exception.getMessage())));
	}

	@ExceptionHandler(GitHubRepositoryNotAccessibleException.class)
	public ResponseEntity<ApiResponse<Void>> handleGitHubRepositoryNotAccessible(
			GitHubRepositoryNotAccessibleException exception) {
		return failure(
				HttpStatus.NOT_FOUND,
				exception.getMessage(),
				List.of(new ApiError("GITHUB_REPOSITORY_NOT_ACCESSIBLE", "repositoryUrl", exception.getMessage())));
	}

	@ExceptionHandler(GitHubApiRateLimitException.class)
	public ResponseEntity<ApiResponse<Void>> handleGitHubApiRateLimit(
			GitHubApiRateLimitException exception) {
		return failure(
				HttpStatus.SERVICE_UNAVAILABLE,
				exception.getMessage(),
				List.of(new ApiError("GITHUB_RATE_LIMIT_EXCEEDED", null, exception.getMessage())));
	}

	@ExceptionHandler(GitHubApiUnavailableException.class)
	public ResponseEntity<ApiResponse<Void>> handleGitHubApiUnavailable(
			GitHubApiUnavailableException exception) {
		return failure(
				HttpStatus.SERVICE_UNAVAILABLE,
				exception.getMessage(),
				List.of(new ApiError("GITHUB_SERVICE_UNAVAILABLE", null, exception.getMessage())));
	}

	@ExceptionHandler(InvalidLineRangeException.class)
	public ResponseEntity<ApiResponse<Void>> handleInvalidLineRange(
			InvalidLineRangeException exception) {
		return failure(
				HttpStatus.BAD_REQUEST,
				exception.getMessage(),
				List.of(new ApiError("INVALID_LINE_RANGE", null, exception.getMessage())));
	}

	@ExceptionHandler(SourceContentUnavailableException.class)
	public ResponseEntity<ApiResponse<Void>> handleSourceContentUnavailable(
			SourceContentUnavailableException exception) {
		return failure(
				HttpStatus.NOT_FOUND,
				exception.getMessage(),
				List.of(new ApiError("SOURCE_CONTENT_UNAVAILABLE", null, exception.getMessage())));
	}

	@ExceptionHandler(InvalidIndexingJobStateException.class)
	public ResponseEntity<ApiResponse<Void>> handleInvalidIndexingJobState(
			InvalidIndexingJobStateException exception) {
		return failure(
				HttpStatus.CONFLICT,
				exception.getMessage(),
				List.of(new ApiError("INVALID_INDEXING_JOB_STATE", "status", exception.getMessage())));
	}

	@ExceptionHandler(DuplicateActiveIndexingJobException.class)
	public ResponseEntity<ApiResponse<Void>> handleDuplicateActiveIndexingJob(
			DuplicateActiveIndexingJobException exception) {
		return failure(
				HttpStatus.CONFLICT,
				exception.getMessage(),
				List.of(new ApiError("DUPLICATE_ACTIVE_INDEXING_JOB", "repositoryId", exception.getMessage())));
	}

	@ExceptionHandler(InvalidCredentialsException.class)
	public ResponseEntity<ApiResponse<Void>> handleInvalidCredentials(InvalidCredentialsException exception) {
		return failure(
				HttpStatus.UNAUTHORIZED,
				exception.getMessage(),
				List.of(new ApiError("INVALID_CREDENTIALS", null, exception.getMessage())));
	}

	@ExceptionHandler(MethodArgumentNotValidException.class)
	public ResponseEntity<ApiResponse<Void>> handleMethodArgumentNotValid(MethodArgumentNotValidException exception) {
		List<ApiError> errors = new ArrayList<>();
		for (MessageSourceResolvable error : exception.getBindingResult().getAllErrors()) {
			String field = null;
			if (error instanceof FieldError) {
				field = ((FieldError) error).getField();
			}
			errors.add(new ApiError("VALIDATION_ERROR", field, defaultMessage(error)));
		}

		return failure(HttpStatus.BAD_REQUEST, "Request validation failed.", List.copyOf(errors));
	}

	@ExceptionHandler(HandlerMethodValidationException.class)
	public ResponseEntity<ApiResponse<Void>> handleHandlerMethodValidation(
			HandlerMethodValidationException exception) {
		List<ApiError> errors = new ArrayList<>();

		for (ParameterValidationResult result : exception.getParameterValidationResults()) {
			String parameterName = parameterName(result.getMethodParameter());
			for (MessageSourceResolvable error : result.getResolvableErrors()) {
				errors.add(new ApiError("VALIDATION_ERROR", parameterName, defaultMessage(error)));
			}
		}

		for (MessageSourceResolvable error : exception.getCrossParameterValidationResults()) {
			errors.add(new ApiError("VALIDATION_ERROR", null, defaultMessage(error)));
		}

		return failure(HttpStatus.BAD_REQUEST, "Request validation failed.", List.copyOf(errors));
	}

	@ExceptionHandler(ConstraintViolationException.class)
	public ResponseEntity<ApiResponse<Void>> handleConstraintViolation(ConstraintViolationException exception) {
		List<ApiError> errors = new ArrayList<>();
		for (jakarta.validation.ConstraintViolation<?> violation : exception.getConstraintViolations()) {
			errors.add(new ApiError(
					"VALIDATION_ERROR",
					violation.getPropertyPath().toString(),
					violation.getMessage()));
		}

		return failure(HttpStatus.BAD_REQUEST, "Request validation failed.", List.copyOf(errors));
	}

	@ExceptionHandler(HttpMessageNotReadableException.class)
	public ResponseEntity<ApiResponse<Void>> handleUnreadableMessage() {
		return failure(
				HttpStatus.BAD_REQUEST,
				"Request body is missing or malformed.",
				List.of(new ApiError("MALFORMED_REQUEST", null, "Provide a valid request body.")));
	}

	@ExceptionHandler(MissingServletRequestParameterException.class)
	public ResponseEntity<ApiResponse<Void>> handleMissingRequestParameter(
			MissingServletRequestParameterException exception) {
		return failure(
				HttpStatus.BAD_REQUEST,
				"Required request parameter is missing.",
				List.of(new ApiError("MISSING_PARAMETER", exception.getParameterName(), exception.getMessage())));
	}

	@ExceptionHandler(MethodArgumentTypeMismatchException.class)
	public ResponseEntity<ApiResponse<Void>> handleArgumentTypeMismatch(
			MethodArgumentTypeMismatchException exception) {
		return failure(
				HttpStatus.BAD_REQUEST,
				"Request parameter has an invalid value.",
				List.of(new ApiError(
						"INVALID_PARAMETER",
						exception.getName(),
						"Value is not of the expected type.")));
	}

	@ExceptionHandler(ResourceNotFoundException.class)
	public ResponseEntity<ApiResponse<Void>> handleResourceNotFound(ResourceNotFoundException exception) {
		String message = StringUtils.hasText(exception.getMessage())
				? exception.getMessage()
				: "Requested resource was not found.";
		return failure(
				HttpStatus.NOT_FOUND,
				message,
				List.of(new ApiError("RESOURCE_NOT_FOUND", null, message)));
	}

	@ExceptionHandler({NoHandlerFoundException.class, NoResourceFoundException.class})
	public ResponseEntity<ApiResponse<Void>> handleRouteNotFound() {
		String message = "Requested resource was not found.";
		return failure(
				HttpStatus.NOT_FOUND,
				message,
				List.of(new ApiError("RESOURCE_NOT_FOUND", null, message)));
	}

	@ExceptionHandler(ResponseStatusException.class)
	public ResponseEntity<ApiResponse<Void>> handleResponseStatus(ResponseStatusException exception) {
		HttpStatusCode status = exception.getStatusCode();
		String message = StringUtils.hasText(exception.getReason())
				? exception.getReason()
				: "Request could not be completed.";
		return failure(
				status,
				message,
				List.of(new ApiError("HTTP_" + status.value(), null, message)));
	}

	@ExceptionHandler(Exception.class)
	public ResponseEntity<ApiResponse<Void>> handleUnexpectedException(Exception exception) {
		LOGGER.error("Unhandled API exception", exception);
		String message = "An unexpected error occurred.";
		return failure(
				HttpStatus.INTERNAL_SERVER_ERROR,
				message,
				List.of(new ApiError("INTERNAL_SERVER_ERROR", null, message)));
	}

	private static ResponseEntity<ApiResponse<Void>> failure(
			HttpStatusCode status,
			String message,
			List<ApiError> errors) {
		return ResponseEntity.status(status).body(ApiResponse.failure(message, errors));
	}

	private static String defaultMessage(MessageSourceResolvable error) {
		return StringUtils.hasText(error.getDefaultMessage())
				? error.getDefaultMessage()
				: "Invalid value.";
	}

	private static String parameterName(MethodParameter parameter) {
		String name = parameter.getParameterName();
		return name != null ? name : "argument[" + parameter.getParameterIndex() + "]";
	}
}
