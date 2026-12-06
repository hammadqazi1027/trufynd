package pk.trufynd.api.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class SellerService {
    private final JdbcTemplate jdbc;

    public SellerService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Map<String, Object> profile(long id) {
        List<Map<String, Object>> rows = jdbc.queryForList("""
                SELECT s.id, s.source, s.name, s.agency_name, s.seller_type, s.rating, s.review_count,
                       s.is_verified, s.city, s.member_since, s.active_ad_count, s.listings_seen, s.logo_url,
                       st.score AS trust_score, st.confidence AS trust_confidence,
                       st.components::text AS trust_components, st.computed_at
                FROM sellers s LEFT JOIN seller_trust_latest st ON st.seller_id = s.id
                WHERE s.id = ?
                """, id);
        if (rows.isEmpty()) return null;
        Map<String, Object> seller = new LinkedHashMap<>(rows.get(0));
        List<Map<String, Object>> reviews = jdbc.queryForList("""
                SELECT rating, title, body, reviewer_name, reviewed_at
                FROM seller_reviews WHERE seller_id = ? ORDER BY reviewed_at DESC NULLS LAST LIMIT 6
                """, id);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("seller", seller);
        out.put("reviews", reviews);
        return out;
    }
}
