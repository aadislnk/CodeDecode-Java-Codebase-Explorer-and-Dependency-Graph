package com.codedecode.security;

import java.io.IOException;
import java.util.UUID;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

public class JwtAuthenticationFilter extends OncePerRequestFilter {

	private final JwtService jwtService;
	private final CustomUserDetailsService userDetailsService;

	public JwtAuthenticationFilter(JwtService jwtService, CustomUserDetailsService userDetailsService) {
		this.jwtService = jwtService;
		this.userDetailsService = userDetailsService;
	}

	@Override
	protected void doFilterInternal(
			HttpServletRequest request,
			HttpServletResponse response,
			FilterChain filterChain) throws ServletException, IOException {
		String authorizationHeader = request.getHeader("Authorization");
		if (!StringUtils.hasText(authorizationHeader) || !authorizationHeader.startsWith("Bearer ")) {
			filterChain.doFilter(request, response);
			return;
		}

		if (SecurityContextHolder.getContext().getAuthentication() == null) {
			String token = authorizationHeader.substring(7).trim();
			authenticateToken(token, request);
		}

		filterChain.doFilter(request, response);
	}

	private void authenticateToken(String token, HttpServletRequest request) {
		try {
			Claims claims = jwtService.extractClaims(token);
			String email = claims.getSubject();
			String userIdClaim = claims.get("userId", String.class);
			if (!StringUtils.hasText(email) || !StringUtils.hasText(userIdClaim)) {
				return;
			}

			UUID tokenUserId = UUID.fromString(userIdClaim);
			AuthenticatedUserPrincipal user = (AuthenticatedUserPrincipal) userDetailsService
					.loadUserByUsername(email);
			if (!jwtService.isTokenValid(claims, user.getUserId(), user.getEmail())
					|| !tokenUserId.equals(user.getUserId())) {
				return;
			}

			UsernamePasswordAuthenticationToken authentication =
					UsernamePasswordAuthenticationToken.authenticated(
							user,
							null,
							user.getAuthorities());
			authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));

			SecurityContext context = SecurityContextHolder.createEmptyContext();
			context.setAuthentication(authentication);
			SecurityContextHolder.setContext(context);
		} catch (JwtException | IllegalArgumentException | AuthenticationException exception) {
			SecurityContextHolder.clearContext();
		}
	}
}
