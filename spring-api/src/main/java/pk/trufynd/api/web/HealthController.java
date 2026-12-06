package pk.trufynd.api.web;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class HealthController {
    private final JdbcTemplate jdbc;

    public HealthController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        Map<String, Object> out = new LinkedHashMap<>();
        try {
            String now = jdbc.queryForObject("SELECT now()::text", String.class);
            out.put("ok", true);
            out.put("service", "trufynd-spring-api");
            out.put("db", "up");
            out.put("now", now);
        } catch (Exception e) {
            out.put("ok", false);
            out.put("db", "down");
        }
        return out;
    }
}
