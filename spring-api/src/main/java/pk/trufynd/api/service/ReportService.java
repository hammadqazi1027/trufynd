package pk.trufynd.api.service;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import pk.trufynd.api.util.JsonUtil;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
public class ReportService {
    private static final Set<String> REASONS = Set.of(
            "stolen_photos", "fake_price", "fake_seller", "already_sold", "scam_message", "other"
    );

    private final JdbcTemplate jdbc;

    public ReportService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Map<String, Object> report(long userId, String uid, String reason, String comment) {
        if (!REASONS.contains(reason)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a valid report reason.");
        }
        Integer exists = jdbc.queryForObject("SELECT count(*)::int FROM trufynd.listings WHERE uid = ?", Integer.class, uid);
        if (exists == null || exists == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Listing not found.");
        }
        try {
            jdbc.update("""
                    INSERT INTO trufynd.reports (user_id, listing_uid, reason, comment)
                    VALUES (?, ?, ?, ?)
                    """, userId, uid, reason, comment == null || comment.isBlank() ? null : comment.substring(0, Math.min(800, comment.length())));
        } catch (DuplicateKeyException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "You have already reported this listing.");
        }

        int open = jdbc.queryForObject(
                "SELECT count(*)::int FROM trufynd.reports WHERE listing_uid = ? AND status = 'open'",
                Integer.class, uid);
        Map<String, Object> score = rescoreReports(uid, open);

        jdbc.update("""
                INSERT INTO trufynd.alerts (user_id, listing_uid, kind, title, message)
                SELECT user_id, ?, 'report', 'A saved listing received a new report',
                       'Another buyer flagged this listing. The trust score has been recalculated.'
                FROM trufynd.watchlist WHERE listing_uid = ? AND user_id <> ?
                """, uid, uid, userId);
        jdbc.update("""
                INSERT INTO trufynd.alerts (user_id, listing_uid, kind, title, message)
                VALUES (?, ?, 'report', 'Report received', ?)
                """, userId, uid, "Thank you. Your report is open and the trust score is now " + score.get("score") + "/100.");

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("ok", true);
        out.put("score", score.get("score"));
        out.put("band", score.get("band"));
        out.put("openReports", open);
        return out;
    }

    public List<Map<String, Object>> myReports(long userId) {
        return jdbc.queryForList("""
                SELECT r.id, r.listing_uid, r.reason, r.comment, r.status, r.created_at,
                       l.title, l.price, l.city
                FROM trufynd.reports r LEFT JOIN trufynd.listings l ON l.uid = r.listing_uid
                WHERE r.user_id = ? ORDER BY r.created_at DESC
                """, userId);
    }

    private Map<String, Object> rescoreReports(String uid, int open) {
        List<Map<String, Object>> rows = jdbc.queryForList(
                "SELECT score, factors::text AS factors FROM trufynd.listing_scores WHERE listing_uid = ?", uid);
        List<Map<String, Object>> factors = rows.isEmpty() ? new ArrayList<>() : JsonUtil.listOfMaps(rows.get(0).get("factors"));
        double points = Math.max(0, 10 - 2.5 * open);
        for (Map<String, Object> factor : factors) {
            if ("reports".equals(factor.get("key"))) {
                factor.put("points", Math.round(points * 10) / 10.0);
                factor.put("openReports", open);
                factor.put("reason", open == 0 ? "No open buyer reports on this listing."
                        : open + " open buyer report" + (open == 1 ? "" : "s") + ". Reports lower the score until reviewed.");
                factor.put("evidence", List.of(open == 0 ? "Clean report history" : open + " open report(s)"));
                double ratio = points / 10.0;
                factor.put("status", ratio >= 0.72 ? "good" : ratio >= 0.4 ? "warn" : "bad");
            }
        }
        int total = (int) Math.round(factors.stream().mapToDouble(f -> {
            Object value = f.get("points");
            return value instanceof Number n ? n.doubleValue() : 0;
        }).sum());
        String band = total >= 70 ? "safe" : total >= 40 ? "caution" : "high";
        jdbc.update("""
                UPDATE trufynd.listing_scores SET score = ?, band = ?, factors = ?::jsonb, computed_at = now()
                WHERE listing_uid = ?
                """, total, band, JsonUtil.write(factors), uid);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("score", total);
        out.put("band", band);
        return out;
    }
}
