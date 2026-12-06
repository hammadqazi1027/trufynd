package pk.trufynd.api.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class VerificationService {
    private final JdbcTemplate jdbc;
    private final ListingMapper mapper;
    private final String salt;
    private final boolean exposeOtp;
    private final SecureRandom random = new SecureRandom();

    public VerificationService(JdbcTemplate jdbc, ListingMapper mapper,
                               @Value("${trufynd.jwt-secret}") String salt,
                               @Value("${trufynd.expose-otp}") boolean exposeOtp) {
        this.jdbc = jdbc;
        this.mapper = mapper;
        this.salt = salt;
        this.exposeOtp = exposeOtp;
    }

    public Map<String, Object> start(long userId, String input) {
        Phone phone = normalize(input);
        if (phone == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a valid Pakistani mobile number, for example 0300 1234567.");
        }
        String code = String.format("%06d", random.nextInt(1_000_000));
        jdbc.update("""
                INSERT INTO trufynd.verifications (user_id, phone, code_hash, expires_at)
                VALUES (?, ?, ?, now() + interval '5 minutes')
                """, userId, phone.e164(), hashCode(phone.e164(), code));
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("sent", true);
        out.put("phone", phone.e164());
        out.put("masked", mapper.maskPhone(phone.e164()));
        out.put("expiresInSeconds", 300);
        if (exposeOtp) out.put("devCode", code);
        return out;
    }

    public Map<String, Object> confirm(long userId, String input, String codeInput) {
        Phone phone = normalize(input);
        if (phone == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a valid mobile number.");
        String code = codeInput == null ? "" : codeInput.replaceAll("\\D", "");
        if (code.length() != 6) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter the 6-digit code.");

        List<Map<String, Object>> rows = jdbc.queryForList("""
                SELECT id, code_hash, expires_at, attempts, verified
                FROM trufynd.verifications WHERE user_id = ? AND phone = ?
                ORDER BY created_at DESC LIMIT 1
                """, userId, phone.e164());
        if (rows.isEmpty()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Request a code first.");
        Map<String, Object> row = rows.get(0);
        boolean verified = Boolean.TRUE.equals(row.get("verified"));
        if (verified) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This number is already verified.");
        Object expiresValue = row.get("expires_at");
        java.time.Instant expires = null;
        if (expiresValue instanceof OffsetDateTime odt) expires = odt.toInstant();
        else if (expiresValue instanceof java.sql.Timestamp ts) expires = ts.toInstant();
        if (expires != null && expires.isBefore(java.time.Instant.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This code has expired. Request a new one.");
        }
        int attempts = ((Number) row.get("attempts")).intValue();
        if (attempts >= 3) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many incorrect attempts. Request a new code.");
        }
        long id = ((Number) row.get("id")).longValue();
        if (!String.valueOf(row.get("code_hash")).equals(hashCode(phone.e164(), code))) {
            jdbc.update("UPDATE trufynd.verifications SET attempts = attempts + 1 WHERE id = ?", id);
            int left = Math.max(0, 2 - attempts);
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "That code is incorrect. " + left + " attempt" + (left == 1 ? "" : "s") + " left.");
        }
        jdbc.update("UPDATE trufynd.verifications SET verified = true WHERE id = ?", id);
        jdbc.update("UPDATE trufynd.users SET phone = ?, phone_verified_at = now() WHERE id = ?", phone.e164(), userId);
        jdbc.update("""
                INSERT INTO trufynd.alerts (user_id, kind, title, message)
                VALUES (?, 'verify', 'Phone number verified', ?)
                """, userId, phone.local() + " is now verified. A Verified badge will appear on your listings in the demo workspace.");
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("verified", true);
        out.put("phone", phone.e164());
        out.put("masked", mapper.maskPhone(phone.e164()));
        out.put("badge", "Verified seller");
        return out;
    }

    public Map<String, Object> status(long userId) {
        Map<String, Object> user = jdbc.queryForList(
                "SELECT phone, phone_verified_at FROM trufynd.users WHERE id = ?", userId).get(0);
        List<Map<String, Object>> pending = jdbc.queryForList("""
                SELECT phone, expires_at, attempts FROM trufynd.verifications
                WHERE user_id = ? AND verified = false ORDER BY created_at DESC LIMIT 1
                """, userId);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("phone", user.get("phone"));
        out.put("masked", user.get("phone") == null ? null : mapper.maskPhone(String.valueOf(user.get("phone"))));
        out.put("verified", user.get("phone_verified_at") != null);
        out.put("verifiedAt", mapper.date(user.get("phone_verified_at")));
        if (!pending.isEmpty()) {
            Map<String, Object> p = pending.get(0);
            Map<String, Object> pendingOut = new LinkedHashMap<>();
            pendingOut.put("phone", p.get("phone"));
            pendingOut.put("masked", mapper.maskPhone(String.valueOf(p.get("phone"))));
            pendingOut.put("expiresAt", mapper.date(p.get("expires_at")));
            pendingOut.put("attempts", p.get("attempts"));
            out.put("pending", pendingOut);
        } else {
            out.put("pending", null);
        }
        return out;
    }

    private Phone normalize(String input) {
        String digits = input == null ? "" : input.replaceAll("\\D", "");
        if (digits.startsWith("92")) digits = "0" + digits.substring(2);
        if (digits.length() == 10 && digits.startsWith("3")) digits = "0" + digits;
        if (!digits.matches("03\\d{9}")) return null;
        return new Phone(digits, "+92" + digits.substring(1));
    }

    private String hashCode(String phone, String code) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] bytes = digest.digest((phone + ":" + code + ":" + salt).getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : bytes) sb.append(String.format("%02x", b));
            return sb.toString();
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    private record Phone(String local, String e164) {}
}
