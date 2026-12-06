package pk.trufynd.api.web;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.*;
import pk.trufynd.api.security.AuthSupport;
import pk.trufynd.api.service.AlertService;

import java.util.Map;

@RestController
@RequestMapping("/api/alerts")
public class AlertController {
    private final AlertService service;

    public AlertController(AlertService service) {
        this.service = service;
    }

    @GetMapping
    public Map<String, Object> list(HttpServletRequest request) {
        return service.list(AuthSupport.require(request).id());
    }

    @PatchMapping("/{id}/read")
    public Map<String, Object> read(@PathVariable long id, HttpServletRequest request) {
        service.read(AuthSupport.require(request).id(), id);
        return Map.of("ok", true);
    }

    @PostMapping("/read-all")
    public Map<String, Object> readAll(HttpServletRequest request) {
        service.readAll(AuthSupport.require(request).id());
        return Map.of("ok", true);
    }

    @DeleteMapping("/{id}")
    public Map<String, Object> delete(@PathVariable long id, HttpServletRequest request) {
        service.delete(AuthSupport.require(request).id(), id);
        return Map.of("ok", true);
    }
}
