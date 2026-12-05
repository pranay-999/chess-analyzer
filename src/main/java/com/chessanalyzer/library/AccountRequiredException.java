package com.chessanalyzer.library;

/** Saving needs a real account: guests can't log back in, so they'd lose what they saved. HTTP 403. */
public class AccountRequiredException extends RuntimeException {

    public AccountRequiredException() {
        super("Create a free account to save analyses and collections (a guest can't log back in to find them).");
    }
}
