package pk.trufynd.api.service;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import pk.trufynd.api.util.JsonUtil;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class WatchlistService {
    private final JdbcTemplate jdbc;
    private final ListingService listings;

    public WatchlistService(JdbcTemplate jdbc, ListingService listings) {
        this.jdbc = jdbc;
        this.listings = listings;
    }

    public Map<String, Object> list(long userId) {
        List<Map<String, Object>> saved = jdbc.queryForList("""
                SELECT id, listing_uid, listing_snapshot::text AS snapshot, price_at_save, created_at
                FROM trufynd.watchlist WHERE user_id = ? ORDER BY created_at DESC
                """, userId);
        List<String> uids = saved.stream().map(s -> String.valueOf(s.get("listing_uid"))).toList();
        Map<String, Map<String, Object>> live = new HashMap<>();
        for (Map<String, Object> card : listings.cards(uids)) {
            live.put(String.valueOf(card.get("uid")), card);
        }

        List<Map<String, Object>> items = new ArrayList<>();
        for (Map<String, Object> row : saved) {
            String uid = String.valueOf(row.get("listing_uid"));
            Map<String, Object> card = live.get(uid);
            Double savedPrice = row.get("price_at_save") == null ? null : ((Number) row.get("price_at_save")).doubleValue();

            if (card != null) {
                double price = ((Number) card.get("price")).doubleValue();
                Map<String, Object> change = null;
                if (savedPrice != null && savedPrice > 0 && price != savedPrice) {
                    double diff = price - savedPrice;
                    double percent = Math.round(diff / savedPrice * 1000) / 10.0;
                    change = new LinkedHashMap<>();
                    change.put("from", savedPrice);
                    change.put("to", price);
                    change.put("amount", diff);
                    change.put("percent", percent);
                    jdbc.update("""
                            INSERT INTO trufynd.alerts (user_id, listing_uid, kind, title, message)
                            VALUES (?, ?, 'price', 'Price change on a saved listing', ?)
                            """, userId, uid, "The asking price moved " + (diff < 0 ? "down" : "up") + " "
                            + Math.abs(percent) + "% to PKR " + String.format("%,.0f", price) + ".");
                    jdbc.update("""
                            UPDATE trufynd.watchlist SET price_at_save = ?, listing_snapshot = ?::jsonb
                            WHERE user_id = ? AND listing_uid = ?
                            """, price, JsonUtil.write(card), userId, uid);
                }
                card.put("saved", true);
                card.put("savedAt", row.get("created_at"));
                card.put("priceAtSave", savedPrice);
                card.put("priceChange", change);
                items.add(card);
            } else {
                Map<String, Object> snap = JsonUtil.map(row.get("snapshot"));
                Map<String, Object> fallback = new LinkedHashMap<>();
                fallback.put("uid", uid);
                fallback.put("title", snap.getOrDefault("title", "Saved listing"));
                fallback.put("price", snap.getOrDefault("price", savedPrice == null ? 0 : savedPrice));
                fallback.put("cover", snap.getOrDefault("image", "/img/house-2.jpg"));
                fallback.put("band", snap.getOrDefault("band", "caution"));
                fallback.put("bandLabel", "safe".equals(snap.get("band")) ? "Safe" : "high".equals(snap.get("band")) ? "High risk" : "Caution");
                fallback.put("score", snap.getOrDefault("score", 50));
                fallback.put("saved", true);
                fallback.put("savedAt", row.get("created_at"));
                fallback.put("priceAtSave", savedPrice);
                fallback.put("priceChange", null);
                fallback.put("unavailable", true);
                items.add(fallback);
            }
        }

        Integer unread = jdbc.queryForObject(
                "SELECT count(*)::int FROM trufynd.alerts WHERE user_id = ? AND is_read = false", Integer.class, userId);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("items", items);
        out.put("unreadAlerts", unread == null ? 0 : unread);
        out.put("count", items.size());
        return out;
    }

    public Map<String, Object> save(long userId, String uid) {
        Map<String, Object> card = listings.card(uid);
        if (card == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Listing not found.");

        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put("title", card.get("title"));
        snapshot.put("price", card.get("price"));
        snapshot.put("image", card.get("cover"));
        snapshot.put("band", card.get("band"));
        snapshot.put("score", card.get("score"));

        List<Map<String, Object>> inserted = jdbc.queryForList("""
                INSERT INTO trufynd.watchlist (user_id, listing_uid, listing_snapshot, price_at_save)
                VALUES (?, ?, ?::jsonb, ?)
                ON CONFLICT (user_id, listing_uid) DO NOTHING
                RETURNING id, created_at
                """, userId, uid, JsonUtil.write(snapshot), card.get("price"));

        if (!inserted.isEmpty()) {
            jdbc.update("""
                    INSERT INTO trufynd.alerts (user_id, listing_uid, kind, title, message)
                    VALUES (?, ?, 'watch', 'Price tracking started', ?)
                    """, userId, uid, "We are watching \"" + shorten(String.valueOf(card.get("title"))) + "\" for price changes and new reports.");
        }
        card.put("saved", true);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("saved", true);
        out.put("listing", card);
        return out;
    }

    public Map<String, Object> remove(long userId, String uid) {
        jdbc.update("DELETE FROM trufynd.watchlist WHERE user_id = ? AND listing_uid = ?", userId, uid);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("saved", false);
        return out;
    }

    private String shorten(String value) {
        return value.length() > 70 ? value.substring(0, 70) : value;
    }
}
