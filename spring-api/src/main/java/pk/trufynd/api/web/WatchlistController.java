package pk.trufynd.api.web;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.*;
import pk.trufynd.api.security.AuthSupport;
import pk.trufynd.api.service.WatchlistService;

import java.util.Map;

@RestController
@RequestMapping("/api/watchlist")
public class WatchlistController {
    private final WatchlistService service;

    public WatchlistController(WatchlistService service) {
        this.service = service;
    }

    @GetMapping
    public Map<String, Object> list(HttpServletRequest request) {
        return service.list(AuthSupport.require(request).id());
    }

    @PostMapping("/{uid}")
    public Map<String, Object> save(@PathVariable String uid, HttpServletRequest request) {
        return service.save(AuthSupport.require(request).id(), uid);
    }

    @DeleteMapping("/{uid}")
    public Map<String, Object> remove(@PathVariable String uid, HttpServletRequest request) {
        return service.remove(AuthSupport.require(request).id(), uid);
    }
}
