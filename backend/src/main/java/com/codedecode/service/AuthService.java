package com.codedecode.service;

import java.util.Locale;
import java.util.UUID;
import com.codedecode.dto.auth.AuthResponse;
import com.codedecode.dto.auth.LoginRequest;
import com.codedecode.dto.auth.RegisterRequest;
import com.codedecode.entity.CodeRepository;
import com.codedecode.entity.UserEntity;
import com.codedecode.exception.EmailAlreadyRegisteredException;
import com.codedecode.exception.InvalidCredentialsException;
import com.codedecode.repository.CodeRepositoryRepository;
import com.codedecode.repository.UserRepository;
import com.codedecode.security.AuthenticatedUserPrincipal;
import com.codedecode.security.JwtService;
import org.hibernate.exception.ConstraintViolationException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

	private static final String EMAIL_UNIQUE_INDEX = "ux_users_email_lower";
	private static final String DEMO_EMAIL = "demo@codedecode.local";
	private static final String DEMO_NAME = "CodeDecode Demo";
	private static final String DEMO_REPOSITORY = "spring-projects/spring-petclinic";

	private final UserRepository userRepository;
	private final CodeRepositoryRepository codeRepositoryRepository;
	private final PasswordEncoder passwordEncoder;
	private final AuthenticationManager authenticationManager;
	private final JwtService jwtService;

	public AuthService(
			UserRepository userRepository,
			CodeRepositoryRepository codeRepositoryRepository,
			PasswordEncoder passwordEncoder,
			AuthenticationManager authenticationManager,
			JwtService jwtService) {
		this.userRepository = userRepository;
		this.codeRepositoryRepository = codeRepositoryRepository;
		this.passwordEncoder = passwordEncoder;
		this.authenticationManager = authenticationManager;
		this.jwtService = jwtService;
	}

	@Transactional
	public AuthResponse loginAsDemoUser() {
		UserEntity user = userRepository.findByEmailIgnoreCase(DEMO_EMAIL).orElse(null);
		if (user == null) {
			user = userRepository.save(new UserEntity(
					DEMO_EMAIL,
					DEMO_NAME,
					passwordEncoder.encode(UUID.randomUUID().toString())));
		}

		if (codeRepositoryRepository.findByOwner_IdAndFullName(user.getId(), DEMO_REPOSITORY).isEmpty()) {
			CodeRepository sampleRepository = new CodeRepository(
					user,
					"spring-petclinic",
					DEMO_REPOSITORY,
					"https://github.com/spring-projects/spring-petclinic.git");
			sampleRepository.setDefaultBranch("main");
			codeRepositoryRepository.save(sampleRepository);
		}

		return createAuthResponse(user.getId(), user.getEmail(), user.getDisplayName());
	}

	@Transactional
	public AuthResponse register(RegisterRequest request) {
		String email = normalizeEmail(request.email());
		if (DEMO_EMAIL.equals(email) || userRepository.findByEmailIgnoreCase(email).isPresent()) {
			throw new EmailAlreadyRegisteredException();
		}

		UserEntity user = new UserEntity(
				email,
				request.displayName().trim(),
				passwordEncoder.encode(request.password()));
		try {
			user = userRepository.saveAndFlush(user);
		} catch (DataIntegrityViolationException exception) {
			if (isEmailUniqueViolation(exception)) {
				throw new EmailAlreadyRegisteredException();
			}
			throw exception;
		}

		return createAuthResponse(user.getId(), user.getEmail(), user.getDisplayName());
	}

	public AuthResponse login(LoginRequest request) {
		try {
			Authentication authentication = authenticationManager.authenticate(
					UsernamePasswordAuthenticationToken.unauthenticated(
							normalizeEmail(request.email()),
							request.password()));

			Object principal = authentication.getPrincipal();
			if (!(principal instanceof AuthenticatedUserPrincipal)) {
				throw new IllegalStateException("Unexpected principal type.");
			}
			AuthenticatedUserPrincipal user =
					(AuthenticatedUserPrincipal) principal;

			return createAuthResponse(user.getUserId(), user.getEmail(), user.getDisplayName());
		} catch (BadCredentialsException | UsernameNotFoundException exception) {
			throw new InvalidCredentialsException();
		}
	}

	private AuthResponse createAuthResponse(UUID userId, String email, String displayName) {
		return new AuthResponse(
				jwtService.generateToken(userId, email),
				"Bearer",
				userId,
				email,
				displayName);
	}

	private static String normalizeEmail(String email) {
		return email.trim().toLowerCase(Locale.ROOT);
	}

	private static boolean isEmailUniqueViolation(Throwable exception) {
		for (Throwable cause = exception; cause != null; cause = cause.getCause()) {
			if (cause instanceof ConstraintViolationException) {
				ConstraintViolationException violation = (ConstraintViolationException) cause;
				if (EMAIL_UNIQUE_INDEX.equals(violation.getConstraintName())) {
					return true;
				}
			}
		}
		return false;
	}
}
