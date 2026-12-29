package com.codedecode.security;

import java.util.UUID;
import org.springframework.security.authentication.AuthenticationCredentialsNotFoundException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

@Service
public class CurrentUserService {

	public UUID getCurrentUserId() {
		Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
		if (authentication == null || !authentication.isAuthenticated()) {
			throw new AuthenticationCredentialsNotFoundException("Authentication is required.");
		}

		Object principalObject = authentication.getPrincipal();
		if (!(principalObject instanceof AuthenticatedUserPrincipal)) {
			throw new AuthenticationCredentialsNotFoundException("Authentication is required.");
		}
		AuthenticatedUserPrincipal principal = (AuthenticatedUserPrincipal) principalObject;
		if (principal.getUserId() == null) {
			throw new AuthenticationCredentialsNotFoundException("Authentication is required.");
		}
		return principal.getUserId();
	}
}
