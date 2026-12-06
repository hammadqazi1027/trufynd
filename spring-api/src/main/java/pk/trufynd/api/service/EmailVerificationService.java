package pk.trufynd.api.service;

import jakarta.mail.internet.MimeMessage;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class EmailVerificationService {
    private final JdbcTemplate jdbc;
    private final JavaMailSender mailSender;
    private final String salt;
    private final String mailFrom;
    private final String mailUsername;
    private final boolean exposeOtp;
    private final SecureRandom random = new SecureRandom();

    public EmailVerificationService(JdbcTemplate jdbc,
                                    JavaMailSender mailSender,
                                    @Value("${trufynd.jwt-secret}") String salt,
                                    @Value("${trufynd.mail-from}") String mailFrom,
                                    @Value("${spring.mail.username:}") String mailUsername,
                                    @Value("${trufynd.expose-otp}") boolean exposeOtp) {
        this.jdbc = jdbc;
        this.mailSender = mailSender;
        this.salt = salt;
        this.mailFrom = mailFrom;
        this.mailUsername = mailUsername;
        this.exposeOtp = exposeOtp;
    }

    public Map<String, Object> start(long userId) {
        List<Map<String, Object>> users = jdbc.queryForList(
                "SELECT email, email_verified_at FROM trufynd.users WHERE id = ?", userId);
        if (users.isEmpty()) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Account not found.");
        String email = String.valueOf(users.get(0).get("email"));
        if (users.get(0).get("email_verified_at") != null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This email is already verified.");
        }
        String code = String.format("%06d", random.nextInt(1_000_000));
        jdbc.update("""
                INSERT INTO trufynd.email_verifications (user_id, email, code_hash, expires_at)
                VALUES (?, ?, ?, now() + interval '10 minutes')
                """, userId, email, hashCode(email, code));

        boolean sent = sendCode(email, code);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("sent", sent);
        out.put("email", email);
        out.put("expiresInSeconds", 600);
        if (!sent || exposeOtp) out.put("devCode", code);
        return out;
    }

    public Map<String, Object> confirm(long userId, String codeInput) {
        String code = codeInput == null ? "" : codeInput.replaceAll("\\D", "");
        if (code.length() != 6) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter the 6-digit code.");
        List<Map<String, Object>> rows = jdbc.queryForList("""
                SELECT id, email, code_hash, expires_at, attempts, verified
                FROM trufynd.email_verifications WHERE user_id = ?
                ORDER BY created_at DESC LIMIT 1
                """, userId);
        if (rows.isEmpty()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Request a code first.");
        Map<String, Object> row = rows.get(0);
        if (Boolean.TRUE.equals(row.get("verified"))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This email is already verified.");
        }
        Object exp = row.get("expires_at");
        Instant expires = exp instanceof OffsetDateTime o ? o.toInstant()
                : exp instanceof java.sql.Timestamp t ? t.toInstant() : null;
        if (expires != null && expires.isBefore(Instant.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This code has expired. Request a new code.");
        }
        int attempts = ((Number) row.get("attempts")).intValue();
        if (attempts >= 5) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many attempts. Request a new code.");
        }
        long id = ((Number) row.get("id")).longValue();
        String email = String.valueOf(row.get("email"));
        if (!String.valueOf(row.get("code_hash")).equals(hashCode(email, code))) {
            jdbc.update("UPDATE trufynd.email_verifications SET attempts = attempts + 1 WHERE id = ?", id);
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "That code is incorrect. " + Math.max(0, 4 - attempts) + " attempt(s) left.");
        }
        jdbc.update("UPDATE trufynd.email_verifications SET verified = true WHERE id = ?", id);
        jdbc.update("UPDATE trufynd.users SET email_verified_at = now() WHERE id = ?", userId);
        jdbc.update("""
                INSERT INTO trufynd.alerts (user_id, kind, title, message)
                VALUES (?, 'verify', 'Email verified', ?)
                """, userId, email + " is now verified. A Verified badge is ready for your profile.");
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("verified", true);
        out.put("email", email);
        out.put("badge", "Verified email");
        return out;
    }

    public Map<String, Object> status(long userId) {
        List<Map<String, Object>> users = jdbc.queryForList(
                "SELECT email, email_verified_at FROM trufynd.users WHERE id = ?", userId);
        if (users.isEmpty()) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Account not found.");
        Map<String, Object> user = users.get(0);
        List<Map<String, Object>> pending = jdbc.queryForList("""
                SELECT email, expires_at, attempts FROM trufynd.email_verifications
                WHERE user_id = ? AND verified = false ORDER BY created_at DESC LIMIT 1
                """, userId);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("email", user.get("email"));
        out.put("verified", user.get("email_verified_at") != null);
        out.put("verifiedAt", user.get("email_verified_at"));
        out.put("pending", pending.isEmpty() ? null : pending.get(0));
        return out;
    }

    private boolean sendCode(String email, String code) {
        if (mailUsername == null || mailUsername.isBlank()) {
            return false;
        }
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, "UTF-8");
            helper.setFrom(mailFrom);
            helper.setTo(email);
            helper.setSubject("Your Trufynd verification code");
            helper.setText("""
                    <div style="font-family:Arial,sans-serif;padding:24px;color:#0B1220">
                      <h2 style="margin:0 0 8px">Verify your Trufynd email</h2>
                      <p style="color:#5B6472">Use this six-digit code to verify your account. It expires in 10 minutes.</p>
                      <p style="font-size:32px;letter-spacing:8px;font-weight:800;color:#1D4ED8;margin:24px 0">%s</p>
                      <p style="color:#5B6472;font-size:12px">If you did not request this, you can ignore this email.</p>
                    </div>
                    """.formatted(code), true);
            mailSender.send(message);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    private String hashCode(String email, String code) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] bytes = digest.digest((email + ":" + code + ":" + salt).getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : bytes) sb.append(String.format("%02x", b));
            return sb.toString();
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }
}
