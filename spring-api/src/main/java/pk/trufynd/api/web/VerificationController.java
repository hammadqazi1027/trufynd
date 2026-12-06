package pk.trufynd.api.web;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.*;
import pk.trufynd.api.config.RateLimiter;
import pk.trufynd.api.security.AuthSupport;
import pk.trufynd.api.service.VerificationService;

import java.util.Map;

@RestController
@RequestMapping("/api/verify")
public class VerificationController {
    private final VerificationService service;
    private final RateLimiter rateLimiter;

    public VerificationController(VerificationService service, RateLimiter rateLimiter) {
        this.service = service;
        this.rateLimiter = rateLimiter;
    }

    @PostMapping("/start")
    public Map<String, Object> start(@RequestBody Map<String, String> body, HttpServletRequest request) {
        rateLimiter.check(request, "verify", 20, 15 * 60_000L);
        return service.start(AuthSupport.require(request).id(), body.get("phone"));
    }

    @PostMapping("/confirm")
    public Map<String, Object> confirm(@RequestBody Map<String, String> body, HttpServletRequest request) {
        rateLimiter.check(request, "verify-confirm", 30, 15 * 60_000L);
        return service.confirm(AuthSupport.require(request).id(), body.get("phone"), body.get("code"));
    }

    @GetMapping("/status")
    public Map<String, Object> status(HttpServletRequest request) {
        return service.status(AuthSupport.require(request).id());
    }
}
