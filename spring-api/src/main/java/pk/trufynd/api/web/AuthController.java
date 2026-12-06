package pk.trufynd.api.web;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import pk.trufynd.api.config.RateLimiter;
import pk.trufynd.api.security.AuthSupport;
import pk.trufynd.api.security.JwtService;
import pk.trufynd.api.service.AuthService;
import pk.trufynd.api.service.RecaptchaService;

import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthService authService;
    private final JwtService jwtService;
    private final RateLimiter rateLimiter;
    private final RecaptchaService recaptchaService;
    @org.springframework.beans.factory.annotation.Value("${trufynd.cookie-secure:false}")
    private boolean cookieSecure;
    @org.springframework.beans.factory.annotation.Value("${trufynd.cookie-same-site:Lax}")
    private String cookieSameSite;

    public AuthController(AuthService authService, JwtService jwtService, RateLimiter rateLimiter,
                          RecaptchaService recaptchaService) {
        this.authService = authService;
        this.jwtService = jwtService;
        this.rateLimiter = rateLimiter;
        this.recaptchaService = recaptchaService;
    }

    @PostMapping("/register")
    public ResponseEntity<Map<String, Object>> register(@RequestBody Map<String, String> body,
                                                        HttpServletRequest request,
                                                        HttpServletResponse response) {
        rateLimiter.check(request, "auth", 30, 15 * 60_000L);
        if (!recaptchaService.verify(body.get("recaptchaToken"), request.getRemoteAddr())) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST, "Please complete the human verification.");
        }
        Map<String, Object> user = authService.register(body.get("name"), body.get("email"), body.get("password"));
        setCookie(response, authService.token(user));
        return ResponseEntity.status(201).body(Map.of("user", user));
    }

    @PostMapping("/login")
    public ResponseEntity<Map<String, Object>> login(@RequestBody Map<String, String> body,
                                                     HttpServletRequest request,
                                                     HttpServletResponse response) {
        rateLimiter.check(request, "auth", 30, 15 * 60_000L);
        if (!recaptchaService.verify(body.get("recaptchaToken"), request.getRemoteAddr())) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST, "Please complete the human verification.");
        }
        Map<String, Object> user = authService.login(body.get("email"), body.get("password"));
        setCookie(response, authService.token(user));
        return ResponseEntity.ok(Map.of("user", user));
    }

    @PostMapping("/logout")
    public ResponseEntity<Map<String, Object>> logout(HttpServletResponse response) {
        ResponseCookie cookie = ResponseCookie.from("tf_session", "")
                .httpOnly(true).sameSite(cookieSameSite).secure(cookieSecure).path("/").maxAge(Duration.ZERO).build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("ok", true);
        return ResponseEntity.ok(out);
    }

    @GetMapping("/me")
    public ResponseEntity<Map<String, Object>> me(HttpServletRequest request) {
        AuthSupport.Principal principal = AuthSupport.optional(request);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("user", principal == null ? null : authService.me(principal.id()));
        return ResponseEntity.ok(out);
    }

    private void setCookie(HttpServletResponse response, String token) {
        ResponseCookie cookie = ResponseCookie.from("tf_session", token)
                .httpOnly(true)
                .sameSite(cookieSameSite)
                .secure(cookieSecure)
                .path("/")
                .maxAge(Duration.ofSeconds(jwtService.ttlSeconds()))
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }
}
