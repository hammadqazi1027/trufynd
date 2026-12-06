package pk.trufynd.api.web;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import pk.trufynd.api.service.EtlService;

import java.util.Map;

@RestController
@RequestMapping("/api/admin")
public class AdminController {
    private final EtlService etl;
    private final String token;

    public AdminController(EtlService etl, @Value("${trufynd.admin-token}") String token) {
        this.etl = etl;
        this.token = token;
    }

    @PostMapping("/refresh")
    public Map<String, Object> refresh(@RequestHeader(value = "X-Admin-Token", defaultValue = "") String provided) {
        check(provided);
        return etl.refresh();
    }

    @PostMapping("/score")
    public Map<String, Object> score(@RequestHeader(value = "X-Admin-Token", defaultValue = "") String provided) {
        check(provided);
        return etl.score();
    }

    private void check(String provided) {
        if (!token.equals(provided)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admin token is invalid.");
        }
    }
}
