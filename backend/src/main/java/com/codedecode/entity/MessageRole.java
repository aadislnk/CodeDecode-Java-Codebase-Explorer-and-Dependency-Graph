package com.codedecode.entity;

import jakarta.persistence.EnumeratedValue;

public enum MessageRole {
	USER("user"),
	ASSISTANT("assistant"),
	SYSTEM("system");

	@EnumeratedValue
	private final String databaseValue;

	MessageRole(String databaseValue) {
		this.databaseValue = databaseValue;
	}
}
