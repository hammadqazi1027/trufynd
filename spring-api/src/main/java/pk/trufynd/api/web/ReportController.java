package pk.trufynd.api.web;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.*;
import pk.trufynd.api.config.RateLimiter;
import pk.trufynd.api.security.AuthSupport;
import pk.trufynd.api.service.ReportService;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class ReportController {
    private final ReportService service;
    private final RateLimiter rateLimiter;

    public ReportController(ReportService service, RateLimiter rateLimiter) {
        this.service = service;
        this.rateLimiter = rateLimiter;
    }

    @PostMapping("/listings/{uid}/report")
    public Map<String, Object> report(@PathVariable String uid, @RequestBody Map<String, String> body,
                                      HttpServletRequest request) {
        rateLimiter.check(request, "report", 25, 60 * 60_000L);
        return service.report(AuthSupport.require(request).id(), uid, body.getOrDefault("reason", ""), body.get("comment"));
    }

    @GetMapping("/reports")
    public Map<String, Object> reports(HttpServletRequest request) {
        List<Map<String, Object>> items = service.myReports(AuthSupport.require(request).id());
        return Map.of("items", items);
    }
}
