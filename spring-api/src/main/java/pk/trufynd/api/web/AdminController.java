package pk.trufynd.api.web;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import pk.trufynd.api.security.AuthSupport;
import pk.trufynd.api.service.EtlService;

import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
public class AdminController {
    private final EtlService etl;
    private final JdbcTemplate jdbc;
    private final String token;

    public AdminController(EtlService etl, JdbcTemplate jdbc, @Value("${trufynd.admin-token}") String token) {
        this.etl = etl;
        this.jdbc = jdbc;
        this.token = token;
    }

    @PostMapping("/refresh")
    public Map<String, Object> refresh(@RequestHeader(value = "X-Admin-Token", defaultValue = "") String provided,
                                       HttpServletRequest request) {
        String actor = check(provided, request);
        audit("refresh", actor);
        return etl.refresh();
    }

    @PostMapping("/score")
    public Map<String, Object> score(@RequestHeader(value = "X-Admin-Token", defaultValue = "") String provided,
                                     HttpServletRequest request) {
        String actor = check(provided, request);
        audit("score", actor);
        return etl.score();
    }

    private String check(String provided, HttpServletRequest request) {
        AuthSupport.Principal principal = AuthSupport.optional(request);
        boolean adminRole = principal != null && "admin".equalsIgnoreCase(principal.role());
        if (!token.equals(provided) && !adminRole) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admin token is invalid.");
        }
        return principal != null ? principal.email() : "admin-token";
    }

    private void audit(String action, String actor) {
        jdbc.update("INSERT INTO trufynd.admin_audit (action, actor, detail) VALUES (?, ?, ?)",
                action, actor, "triggered from API");
    }
}

