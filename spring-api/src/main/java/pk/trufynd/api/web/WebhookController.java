package pk.trufynd.api.web;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Map;

@RestController
@RequestMapping("/api/webhooks")
public class WebhookController {
    private final JdbcTemplate jdbc;
    private final String secret;

    public WebhookController(JdbcTemplate jdbc, @Value("${trufynd.webhook-secret:}") String secret) {
        this.jdbc = jdbc;
        this.secret = secret;
    }

    @PostMapping("/email")
    public ResponseEntity<Map<String, Object>> email(
            @RequestBody String body,
            @RequestHeader(value = "X-Trufynd-Signature", defaultValue = "") String signature) {
        if (secret == null || secret.isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Webhook secret is not configured.");
        }
        String expected = hmac(body);
        if (!MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8), signature.getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid webhook signature.");
        }
        jdbc.update("INSERT INTO trufynd.webhook_events (provider, payload) VALUES ('email', ?)", body);
        return ResponseEntity.status(202).body(Map.of("ok", true));
    }

    private String hmac(String body) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] bytes = mac.doFinal(body.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : bytes) sb.append(String.format("%02x", b));
            return sb.toString();
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }
}
