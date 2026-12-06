package pk.trufynd.api.security;

import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class AuthFilter extends OncePerRequestFilter {
    public static final String USER_ID = "tf.userId";
    public static final String USER_EMAIL = "tf.email";
    public static final String USER_NAME = "tf.name";
    public static final String USER_ROLE = "tf.role";
    public static final String COOKIE_NAME = "tf_session";

    private final JwtService jwtService;

    public AuthFilter(JwtService jwtService) {
        this.jwtService = jwtService;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String token = null;
        if (request.getCookies() != null) {
            for (Cookie cookie : request.getCookies()) {
                if (COOKIE_NAME.equals(cookie.getName())) {
                    token = cookie.getValue();
                    break;
                }
            }
        }
        String header = request.getHeader("Authorization");
        if (token == null && header != null && header.startsWith("Bearer ")) {
            token = header.substring(7);
        }

        if (token != null) {
            try {
                Claims claims = jwtService.parse(token);
                request.setAttribute(USER_ID, Long.valueOf(claims.getSubject()));
                request.setAttribute(USER_EMAIL, claims.get("email", String.class));
                request.setAttribute(USER_NAME, claims.get("name", String.class));
                request.setAttribute(USER_ROLE, claims.get("role", String.class));
            } catch (Exception ignored) {
                // Expired or invalid cookies are treated as a guest.
            }
        }
        chain.doFilter(request, response);
    }
}
