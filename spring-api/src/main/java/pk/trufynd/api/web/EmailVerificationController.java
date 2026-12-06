package pk.trufynd.api.web;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.*;
import pk.trufynd.api.config.RateLimiter;
import pk.trufynd.api.security.AuthSupport;
import pk.trufynd.api.service.EmailVerificationService;

import java.util.Map;

@RestController
@RequestMapping("/api/verify/email")
public class EmailVerificationController {
    private final EmailVerificationService service;
    private final RateLimiter rateLimiter;

    public EmailVerificationController(EmailVerificationService service, RateLimiter rateLimiter) {
        this.service = service;
        this.rateLimiter = rateLimiter;
    }

    @PostMapping("/start")
    public Map<String, Object> start(HttpServletRequest request) {
        rateLimiter.check(request, "email-verify", 10, 15 * 60_000L);
        return service.start(AuthSupport.require(request).id());
    }

    @PostMapping("/confirm")
    public Map<String, Object> confirm(@RequestBody Map<String, String> body, HttpServletRequest request) {
        rateLimiter.check(request, "email-verify-confirm", 25, 15 * 60_000L);
        return service.confirm(AuthSupport.require(request).id(), body.get("code"));
    }

    @GetMapping("/status")
    public Map<String, Object> status(HttpServletRequest request) {
        return service.status(AuthSupport.require(request).id());
    }
}
