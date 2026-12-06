package pk.trufynd.api.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;

import java.util.Map;

@Service
public class RecaptchaService {
    private final String secret;
    private final RestClient client = RestClient.create("https://www.google.com");

    public RecaptchaService(@Value("${trufynd.recaptcha-secret:}") String secret) {
        this.secret = secret;
    }

    public boolean verify(String token, String ip) {
        if (secret == null || secret.isBlank()) return true;
        if (token == null || token.isBlank()) return false;
        try {
            MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
            form.add("secret", secret);
            form.add("response", token);
            form.add("remoteip", ip);
            Map<?, ?> body = client.post()
                    .uri("/recaptcha/api/siteverify")
                    .body(form)
                    .retrieve()
                    .body(Map.class);
            return body != null && Boolean.TRUE.equals(body.get("success"));
        } catch (Exception e) {
            return false;
        }
    }
}
