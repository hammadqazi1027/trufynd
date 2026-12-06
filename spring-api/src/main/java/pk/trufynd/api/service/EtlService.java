package pk.trufynd.api.service;

import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;

@Service
public class EtlService {
    private final JdbcTemplate jdbc;

    public EtlService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional
    public Map<String, Object> refresh() {
        jdbc.execute("SET LOCAL statement_timeout = 0");
        jdbc.execute("TRUNCATE trufynd.listings");
        jdbc.execute(read("sql/refresh-listings.sql"));
        jdbc.execute("ANALYZE trufynd.listings");
        Integer count = jdbc.queryForObject("SELECT count(*)::int FROM trufynd.listings", Integer.class);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("ok", true);
        out.put("listings", count);
        return out;
    }

    @Transactional
    public Map<String, Object> score() {
        jdbc.execute("SET LOCAL statement_timeout = 0");
        jdbc.execute("SET LOCAL work_mem = '128MB'");
        jdbc.execute(read("sql/score-listings.sql"));
        jdbc.execute("ANALYZE trufynd.listing_scores");
        Integer count = jdbc.queryForObject("SELECT count(*)::int FROM trufynd.listing_scores", Integer.class);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("ok", true);
        out.put("scored", count);
        return out;
    }

    private String read(String path) {
        try {
            return new String(new ClassPathResource(path).getInputStream().readAllBytes(), StandardCharsets.UTF_8);
        } catch (Exception e) {
            throw new IllegalStateException("Could not load " + path, e);
        }
    }
}
