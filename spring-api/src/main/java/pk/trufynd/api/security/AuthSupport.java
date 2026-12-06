package pk.trufynd.api.security;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public final class AuthSupport {
    private AuthSupport() {}

    public record Principal(long id, String email, String name) {}

    public static Principal optional(HttpServletRequest request) {
        Object id = request.getAttribute(AuthFilter.USER_ID);
        if (id == null) return null;
        return new Principal(
                ((Number) id).longValue(),
                String.valueOf(request.getAttribute(AuthFilter.USER_EMAIL)),
                String.valueOf(request.getAttribute(AuthFilter.USER_NAME))
        );
    }

    public static Principal require(HttpServletRequest request) {
        Principal principal = optional(request);
        if (principal == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Please sign in to continue.");
        }
        return principal;
    }
}
