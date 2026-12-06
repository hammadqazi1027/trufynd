package pk.trufynd.api.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class AlertService {
    private final JdbcTemplate jdbc;
    private final ListingService listings;

    public AlertService(JdbcTemplate jdbc, ListingService listings) {
        this.jdbc = jdbc;
        this.listings = listings;
    }

    public Map<String, Object> list(long userId) {
        List<Map<String, Object>> alerts = jdbc.queryForList("""
                SELECT id, listing_uid, kind, title, message, is_read, created_at
                FROM trufynd.alerts WHERE user_id = ? ORDER BY created_at DESC LIMIT 60
                """, userId);
        List<String> uids = alerts.stream()
                .map(a -> a.get("listing_uid"))
                .filter(v -> v != null)
                .map(String::valueOf)
                .distinct()
                .toList();
        Map<String, Map<String, Object>> live = new HashMap<>();
        for (Map<String, Object> card : listings.cards(uids)) {
            live.put(String.valueOf(card.get("uid")), card);
        }

        List<Map<String, Object>> items = new ArrayList<>();
        for (Map<String, Object> alert : alerts) {
            Map<String, Object> out = new LinkedHashMap<>(alert);
            Object uid = alert.get("listing_uid");
            Map<String, Object> card = uid == null ? null : live.get(String.valueOf(uid));
            if (card != null) {
                Map<String, Object> mini = new LinkedHashMap<>();
                mini.put("uid", card.get("uid"));
                mini.put("title", card.get("title"));
                mini.put("cover", card.get("cover"));
                mini.put("score", card.get("score"));
                mini.put("band", card.get("band"));
                out.put("listing", mini);
            } else {
                out.put("listing", null);
            }
            out.put("created_at", String.valueOf(alert.get("created_at")));
            items.add(out);
        }
        long unread = items.stream().filter(a -> !Boolean.TRUE.equals(a.get("is_read"))).count();
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("items", items);
        result.put("unread", unread);
        return result;
    }

    public void read(long userId, long id) {
        jdbc.update("UPDATE trufynd.alerts SET is_read = true WHERE id = ? AND user_id = ?", id, userId);
    }

    public void readAll(long userId) {
        jdbc.update("UPDATE trufynd.alerts SET is_read = true WHERE user_id = ?", userId);
    }

    public void delete(long userId, long id) {
        jdbc.update("DELETE FROM trufynd.alerts WHERE id = ? AND user_id = ?", id, userId);
    }
}
