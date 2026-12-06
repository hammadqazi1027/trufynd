package pk.trufynd.api.web;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import pk.trufynd.api.config.RateLimiter;
import pk.trufynd.api.security.AuthSupport;
import pk.trufynd.api.service.HomeService;
import pk.trufynd.api.service.ListingService;
import pk.trufynd.api.service.NlpParser;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class ListingController {
    private final ListingService listings;
    private final HomeService home;
    private final NlpParser parser;
    private final RateLimiter rateLimiter;

    public ListingController(ListingService listings, HomeService home, NlpParser parser, RateLimiter rateLimiter) {
        this.listings = listings;
        this.home = home;
        this.parser = parser;
        this.rateLimiter = rateLimiter;
    }

    @GetMapping("/home")
    public Map<String, Object> home() {
        return home.home();
    }

    @GetMapping("/meta")
    public Map<String, Object> meta() {
        return home.meta();
    }

    @GetMapping("/parse")
    public Map<String, Object> parse(@RequestParam(value = "q", defaultValue = "") String q,
                                     HttpServletRequest request) {
        rateLimiter.check(request, "parse", 200, 60_000L);
        return parser.parse(q);
    }

    @GetMapping("/listings")
    public Map<String, Object> search(@RequestParam Map<String, String> input, HttpServletRequest request) {
        rateLimiter.check(request, "search", 180, 60_000L);
        Map<String, String> params = new LinkedHashMap<>(input);
        String q = params.getOrDefault("q", "").trim();
        Map<String, Object> parsed = null;

        if (!q.isBlank()) {
            parsed = parser.parse(q);
            @SuppressWarnings("unchecked")
            Map<String, Object> f = (Map<String, Object>) parsed.get("filters");
            boolean nested = f.containsKey("purpose") || f.containsKey("group") || f.containsKey("city")
                    || f.containsKey("minPrice") || f.containsKey("maxPrice") || f.containsKey("beds");
            if (nested) {
                putIfAbsent(params, "purpose", f.get("purpose"));
                putIfAbsent(params, "group", f.get("group"));
                putIfAbsent(params, "city", f.get("city"));
                putIfAbsent(params, "minPrice", f.get("minPrice"));
                putIfAbsent(params, "maxPrice", f.get("maxPrice"));
                putIfAbsent(params, "beds", f.get("beds"));
                params.put("q", String.valueOf(f.getOrDefault("q", "")));
            } else if (f.get("q") != null) {
                params.put("q", String.valueOf(f.get("q")));
            }
        }

        AuthSupport.Principal user = AuthSupport.optional(request);
        Map<String, Object> result = listings.search(params, user == null ? null : user.id());
        result.put("parsed", parsed);
        return result;
    }

    @GetMapping("/listings/{uid}/similar")
    public Map<String, Object> similar(@PathVariable String uid) {
        return Map.of("items", listings.similar(uid));
    }

    @GetMapping("/listings/{uid}")
    public Map<String, Object> detail(@PathVariable String uid, HttpServletRequest request) {
        AuthSupport.Principal user = AuthSupport.optional(request);
        Map<String, Object> listing = listings.detail(uid, user == null ? null : user.id());
        if (listing == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Listing not found.");
        return Map.of("listing", listing);
    }

    private void putIfAbsent(Map<String, String> params, String key, Object value) {
        if (value == null || String.valueOf(value).isBlank()) return;
        if (!params.containsKey(key) || params.get(key) == null || params.get(key).isBlank()) {
            params.put(key, String.valueOf(value));
        }
    }
}
