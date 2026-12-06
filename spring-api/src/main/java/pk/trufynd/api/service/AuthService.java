package pk.trufynd.api.service;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import pk.trufynd.api.security.JwtService;
import pk.trufynd.api.util.JsonUtil;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

@Service
public class AuthService {
    private static final Pattern EMAIL = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$");
    private final JdbcTemplate jdbc;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(JdbcTemplate jdbc, PasswordEncoder passwordEncoder, JwtService jwtService) {
        this.jdbc = jdbc;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    public Map<String, Object> register(String name, String emailInput, String password) {
        String cleanName = name == null ? "" : name.trim();
        String email = emailInput == null ? "" : emailInput.trim().toLowerCase();
        if (cleanName.length() < 2) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please enter your name.");
        if (!EMAIL.matcher(email).matches()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please enter a valid email address.");
        if (password == null || password.length() < 8) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password must be at least 8 characters.");
        Integer exists = jdbc.queryForObject("SELECT count(*) FROM trufynd.users WHERE lower(email) = ?", Integer.class, email);
        if (exists != null && exists > 0) throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this email already exists. Try signing in.");

        try {
            Map<String, Object> row = jdbc.queryForList("""
                    INSERT INTO trufynd.users (email, name, password_hash)
                    VALUES (?, ?, ?)
                    RETURNING id, email, name, role, phone, phone_verified_at, email_verified_at, created_at
                    """, email, cleanName, passwordEncoder.encode(password)).get(0);
            Long id = ((Number) row.get("id")).longValue();
            jdbc.update("""
                    INSERT INTO trufynd.alerts (user_id, kind, title, message)
                    VALUES (?, 'system', 'Welcome to Trufynd', ?)
                    """, id, "Search 69,000 listings, open any trust report, and save the ones you want us to watch.");
            return user(row);
        } catch (DuplicateKeyException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this email already exists. Try signing in.");
        }
    }

    public Map<String, Object> login(String emailInput, String password) {
        String email = emailInput == null ? "" : emailInput.trim().toLowerCase();
        if (email.isBlank() || password == null || password.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter your email and password.");
        }
        List<Map<String, Object>> rows = jdbc.queryForList("""
                SELECT id, email, name, role, phone, phone_verified_at, email_verified_at, created_at, password_hash
                FROM trufynd.users WHERE lower(email) = ?
                """, email);
        if (rows.isEmpty() || !passwordEncoder.matches(password, String.valueOf(rows.get(0).get("password_hash")))) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Email or password is incorrect.");
        }
        return user(rows.get(0));
    }

    public Map<String, Object> me(long userId) {
        List<Map<String, Object>> rows = jdbc.queryForList("""
                SELECT id, email, name, role, phone, phone_verified_at, email_verified_at, created_at
                FROM trufynd.users WHERE id = ?
                """, userId);
        return rows.isEmpty() ? null : user(rows.get(0));
    }

    public String token(Map<String, Object> user) {
        return jwtService.create(((Number) user.get("id")).longValue(),
                String.valueOf(user.get("email")), String.valueOf(user.get("name")),
                String.valueOf(user.getOrDefault("role", "buyer")));
    }

    private Map<String, Object> user(Map<String, Object> row) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", row.get("id"));
        out.put("email", row.get("email"));
        out.put("name", row.get("name"));
        out.put("role", row.getOrDefault("role", "buyer"));
        out.put("phone", row.get("phone"));
        out.put("phoneVerified", row.get("phone_verified_at") != null);
        out.put("emailVerified", row.get("email_verified_at") != null);
        out.put("createdAt", row.get("created_at"));
        return out;
    }
}
