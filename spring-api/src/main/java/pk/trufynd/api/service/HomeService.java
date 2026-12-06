package pk.trufynd.api.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import pk.trufynd.api.util.Categories;
import pk.trufynd.api.util.JsonUtil;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
public class HomeService {
    private final JdbcTemplate jdbc;
    private final ListingService listings;
    private final ListingMapper mapper;

    private volatile Map<String, Object> homeCache;
    private volatile long homeAt;
    private volatile Map<String, Object> metaCache;
    private volatile long metaAt;

    public HomeService(JdbcTemplate jdbc, ListingService listings, ListingMapper mapper) {
        this.jdbc = jdbc;
        this.listings = listings;
        this.mapper = mapper;
    }

    public Map<String, Object> home() {
        long now = System.currentTimeMillis();
        if (homeCache != null && now - homeAt < 5 * 60_000L) return homeCache;
        Map<String, Object> cached = readCache("home");
        if (cached != null) {
            homeCache = cached;
            homeAt = now;
            return cached;
        }
        Map<String, Object> built = buildHome();
        writeCache("home", built);
        homeCache = built;
        homeAt = now;
        return built;
    }

    public Map<String, Object> meta() {
        long now = System.currentTimeMillis();
        if (metaCache != null && now - metaAt < 5 * 60_000L) return metaCache;
        Map<String, Object> cached = readCache("meta");
        if (cached != null) {
            metaCache = cached;
            metaAt = now;
            return cached;
        }
        Map<String, Object> built = buildMeta();
        writeCache("meta", built);
        metaCache = built;
        metaAt = now;
        return built;
    }

    private Map<String, Object> buildHome() {
        Map<String, Object> stats = jdbc.queryForList("""
                SELECT
                  (SELECT count(*)::int FROM trufynd.listings) AS listings,
                  (SELECT count(*)::int FROM trufynd.listing_scores) AS checked,
                  (SELECT count(*)::int FROM trufynd.listing_scores WHERE band = 'high') AS high_risk,
                  (SELECT count(*)::int FROM trufynd.listing_scores WHERE band = 'safe') AS safe,
                  (SELECT count(*)::int FROM sellers) AS sellers,
                  (SELECT count(*)::int FROM sellers WHERE is_verified) AS verified_sellers,
                  (SELECT count(DISTINCT city)::int FROM trufynd.listings WHERE city IS NOT NULL) AS cities,
                  (SELECT max(last_seen) FROM trufynd.listings) AS last_updated,
                  (SELECT round(avg(score))::int FROM trufynd.listing_scores) AS avg_score
                """).get(0);
        stats = normalizeStats(stats);

        String pickSql = """
                WITH top AS (
                  SELECT listing_uid, score, band, factors::text AS factors, computed_at
                  FROM trufynd.listing_scores WHERE score >= 45 ORDER BY score DESC LIMIT 400
                )
                SELECT %s, t.score, t.band, t.factors, t.computed_at, false AS saved
                FROM top t JOIN trufynd.listings l ON l.uid = t.listing_uid
                WHERE l.price > 0 AND l.image_count >= 3
                ORDER BY random() LIMIT 80
                """.formatted(SqlQueries.cardColumns("l"));
        List<Map<String, Object>> pickRows = jdbc.queryForList(pickSql);
        List<Map<String, Object>> mappedPicks = pickRows.stream().map(r -> mapper.toListing(r, false)).toList();
        List<Map<String, Object>> picks = new ArrayList<>();
        Set<String> seen = new LinkedHashSet<>();
        for (Map<String, Object> item : mappedPicks) {
            String group = String.valueOf(item.get("group"));
            if (seen.contains(group)) continue;
            seen.add(group);
            picks.add(item);
            if (picks.size() >= 6) break;
        }
        for (Map<String, Object> item : mappedPicks) {
            if (picks.size() >= 6) break;
            if (picks.stream().noneMatch(x -> x.get("uid").equals(item.get("uid")))) picks.add(item);
        }

        String riskySql = "SELECT " + SqlQueries.cardColumns("l")
                + ", ls.score, ls.band, ls.factors::text AS factors, ls.computed_at, false AS saved"
                + " FROM trufynd.listings l JOIN trufynd.listing_scores ls ON ls.listing_uid = l.uid"
                + " WHERE ls.band = 'high' ORDER BY ls.score ASC, l.price DESC LIMIT 4";
        List<Map<String, Object>> risky = jdbc.queryForList(riskySql).stream()
                .map(r -> mapper.toListing(r, false)).toList();

        Map<String, Object> meta = buildMeta();
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("stats", stats);
        out.put("picks", picks);
        out.put("risky", risky);
        out.put("sources", meta.get("sources"));
        out.put("bands", meta.get("bands"));
        out.put("purpose", meta.get("purpose"));
        List<Map<String, Object>> cities = castList(meta.get("cities"));
        out.put("cities", cities.subList(0, Math.min(12, cities.size())));
        out.put("generatedAt", Instant.now().toString());
        return out;
    }

    private Map<String, Object> buildMeta() {
        List<Map<String, Object>> purpose = jdbc.queryForList(
                "SELECT purpose, count(*)::int AS count FROM trufynd.listings GROUP BY purpose");
        List<Map<String, Object>> groups = jdbc.queryForList(
                "SELECT category_slug, category_name, count(*)::int AS count FROM trufynd.listings GROUP BY 1,2 ORDER BY 3 DESC");
        List<Map<String, Object>> cities = jdbc.queryForList(
                "SELECT city, count(*)::int AS count FROM trufynd.listings WHERE city IS NOT NULL GROUP BY city ORDER BY 2 DESC LIMIT 40");
        List<Map<String, Object>> sources = jdbc.queryForList(
                "SELECT source, source_label, count(*)::int AS count FROM trufynd.listings GROUP BY 1,2 ORDER BY 3 DESC");
        List<Map<String, Object>> bands = jdbc.queryForList(
                "SELECT band, count(*)::int AS count FROM trufynd.listing_scores GROUP BY band");
        List<Map<String, Object>> priceStats = jdbc.queryForList("""
                SELECT purpose,
                       percentile_cont(0.1) WITHIN GROUP (ORDER BY price) AS p10,
                       percentile_cont(0.5) WITHIN GROUP (ORDER BY price) AS p50,
                       percentile_cont(0.9) WITHIN GROUP (ORDER BY price) AS p90
                FROM trufynd.listings WHERE price > 0 GROUP BY purpose
                """);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("purpose", purpose);
        out.put("groups", groups);
        out.put("cities", cities);
        out.put("sources", sources);
        out.put("bands", bands);
        out.put("priceStats", priceStats);
        return out;
    }

    private Map<String, Object> normalizeStats(Map<String, Object> stats) {
        Map<String, Object> out = new LinkedHashMap<>(stats);
        out.put("last_updated", mapper.date(stats.get("last_updated")));
        return out;
    }

    @SuppressWarnings("unchecked")
    private List<Map<String, Object>> castList(Object value) {
        return value instanceof List<?> list ? (List<Map<String, Object>>) list : List.of();
    }

    private Map<String, Object> readCache(String key) {
        List<Map<String, Object>> rows = jdbc.queryForList(
                "SELECT value::text AS value FROM trufynd.app_cache WHERE key = ?", key);
        return rows.isEmpty() ? null : JsonUtil.map(rows.get(0).get("value"));
    }

    private void writeCache(String key, Map<String, Object> value) {
        jdbc.update("""
                INSERT INTO trufynd.app_cache (key, value, updated_at) VALUES (?, ?::jsonb, now())
                ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()
                """, key, JsonUtil.write(value));
    }
}
