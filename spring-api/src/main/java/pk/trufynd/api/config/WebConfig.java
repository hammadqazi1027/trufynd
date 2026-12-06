package pk.trufynd.api.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebConfig implements WebMvcConfigurer {
    @Value("${trufynd.web-origin}")
    private String webOrigin;

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        String[] origins = webOrigin.split(",");
        for (int i = 0; i < origins.length; i++) origins[i] = origins[i].trim();
        registry.addMapping("/api/**")
                .allowedOrigins(origins)
                .allowedOriginPatterns("https://*.vercel.app")
                .allowedMethods("GET", "POST", "PATCH", "DELETE", "OPTIONS")
                .allowedHeaders("*")
                .allowCredentials(true);
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(12);
    }
}
