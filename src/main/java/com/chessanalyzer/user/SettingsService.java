package com.chessanalyzer.user;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Your look settings, kept with your account. The server doesn't need to understand them (the
 * browser reads and writes them), so they're stored as JSON text. It only checks that it really
 * is a small JSON object, and only ever touches the logged-in user's own row.
 */
@Service
@Transactional
public class SettingsService {

    static final int MAX_LENGTH = 2000;   // a handful of settings; anything bigger is a mistake (or abuse)

    private final UserRepository users;

    public SettingsService(UserRepository users) {
        this.users = users;
    }

    @Transactional(readOnly = true)
    public String load(UserPrincipal me) {
        String saved = user(me).getSettings();
        return saved == null ? "{}" : saved;
    }

    public void save(UserPrincipal me, String json) {
        String trimmed = json == null ? "" : json.trim();
        if (trimmed.length() > MAX_LENGTH) throw new IllegalArgumentException("Settings are too large");
        if (!trimmed.startsWith("{") || !trimmed.endsWith("}")) throw new IllegalArgumentException("Settings must be a JSON object");
        user(me).updateSettings(trimmed);   // dirty checking writes it at commit
    }

    private User user(UserPrincipal me) {
        return users.findById(me.id()).orElseThrow(() -> new IllegalArgumentException("Your account no longer exists"));
    }
}
