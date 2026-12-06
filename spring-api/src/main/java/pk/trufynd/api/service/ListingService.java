package pk.trufynd.api.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import pk.trufynd.api.util.Categories;
import pk.trufynd.api.util.JsonUtil;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
public class ListingService {
    private final JdbcTemplate jdbc;
    private final ListingMapper mapper;

    public ListingService(JdbcTemplate jdbc, ListingMapper mapper) {
        this.jdbc = jdbc;
        this.mapper = mapper;
    }

    public Map<String, Object> search(Map<String, String> p, Long userId) {
        int page = Math.max(1, parseInt(p.get("page"), 1));
        int pageSize = Math.min(48, Math.max(1, parseInt(p.get("pageSize"), 12)));
        String q = trim(p.get("q"));
        String group = trim(p.get("group"));
        String purpose = trim(p.get("purpose"));
        String city = trim(p.get("city"));
        String source = trim(p.get("source"));
        String band = trim(p.get("band"));
        Double minPrice = parseDouble(p.get("minPrice"));
        Double maxPrice = parseDouble(p.get("maxPrice"));
        Integer beds = parseIntOrNull(p.get("beds"));
        Integer baths = parseIntOrNull(p.get("baths"));
        Integer minScore = parseIntOrNull(p.get("minScore"));
        boolean hasImages = "true".equalsIgnoreCase(p.get("hasImages"));
        String sort = trim(p.get("sort"));

        List<Object> args = new ArrayList<>();
        String savedSelect = userId == null ? "false AS saved"
                : "EXISTS(SELECT 1 FROM trufynd.watchlist w WHERE w.user_id = ? AND w.listing_uid = l.uid) AS saved";
        if (userId != null) args.add(userId);

        StringBuilder where = new StringBuilder(" WHERE 1=1");
        if (!group.isBlank() && !"all".equals(group) && !"property".equals(group)) {
            List<String> slugs = Categories.GROUPS.get(group);
            if (slugs != null && !slugs.isEmpty()) {
                where.append(" AND l.category_slug IN (")
                        .append(String.join(",", java.util.Collections.nCopies(slugs.size(), "?")))
                        .append(")");
                args.addAll(slugs);
            }
        }
        if (!purpose.isBlank()) { where.append(" AND l.purpose = ?"); args.add(purpose); }
        if (!city.isBlank()) { where.append(" AND lower(l.city) = lower(?)"); args.add(city); }
        if (!q.isBlank()) {
            where.append(" AND (l.title ILIKE ? OR coalesce(l.summary,'') ILIKE ? OR coalesce(l.location,'') ILIKE ? OR coalesce(l.description,'') ILIKE ?)");
            String like = "%" + q + "%";
            args.add(like); args.add(like); args.add(like); args.add(like);
        }
        if (minPrice != null) { where.append(" AND l.price >= ?"); args.add(minPrice); }
        if (maxPrice != null) { where.append(" AND l.price <= ?"); args.add(maxPrice); }
        if (beds != null) { where.append(" AND coalesce(l.rooms,0) >= ?"); args.add(beds); }
        if (baths != null) { where.append(" AND coalesce(l.baths,0) >= ?"); args.add(baths); }
        if (!source.isBlank()) { where.append(" AND l.source = ?"); args.add(source); }
        if (!band.isBlank()) { where.append(" AND ls.band = ?"); args.add(band); }
        if (minScore != null) { where.append(" AND ls.score >= ?"); args.add(minScore); }
        if (hasImages) where.append(" AND l.image_count > 0");

        String order = switch (sort) {
            case "price_asc" -> " ORDER BY l.price ASC NULLS LAST, ls.score DESC NULLS LAST";
            case "price_desc" -> " ORDER BY l.price DESC NULLS LAST";
            case "newest" -> " ORDER BY l.last_seen DESC NULLS LAST";
            case "trust" -> " ORDER BY ls.score DESC NULLS LAST, l.last_seen DESC";
            case "risk" -> " ORDER BY ls.score ASC NULLS LAST, l.last_seen DESC";
            default -> " ORDER BY ls.score DESC NULLS LAST, l.last_seen DESC";
        };

        String sql = "SELECT " + SqlQueries.cardColumns("l") + ", ls.score, ls.band, ls.factors::text AS factors, ls.computed_at, "
                + "count(*) OVER()::int AS total_count, " + savedSelect
                + " FROM trufynd.listings l LEFT JOIN trufynd.listing_scores ls ON ls.listing_uid = l.uid"
                + where + order + " LIMIT " + pageSize + " OFFSET " + ((page - 1) * pageSize);

        List<Map<String, Object>> rows = jdbc.queryForList(sql, args.toArray());
        List<Map<String, Object>> items = rows.stream().map(r -> mapper.toListing(r, false)).toList();
        int total = rows.isEmpty() ? 0 : mapper.intVal(rows.get(0).get("total_count"), 0);

        Map<String, Object> filters = new LinkedHashMap<>();
        filters.put("q", q); filters.put("group", group); filters.put("purpose", purpose); filters.put("city", city);
        filters.put("minPrice", minPrice); filters.put("maxPrice", maxPrice); filters.put("beds", beds);
        filters.put("band", band); filters.put("source", source); filters.put("sort", sort);
        filters.put("page", page); filters.put("pageSize", pageSize);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("items", items);
        out.put("total", total);
        out.put("page", page);
        out.put("pageSize", pageSize);
        out.put("pageCount", Math.max(1, (int) Math.ceil(total / (double) pageSize)));
        out.put("filters", filters);
        return out;
    }

    public Map<String, Object> detail(String uid, Long userId) {
        List<Object> args = new ArrayList<>();
        String savedSelect = userId == null ? "false AS saved, false AS reported"
                : "EXISTS(SELECT 1 FROM trufynd.watchlist w WHERE w.user_id = ? AND w.listing_uid = l.uid) AS saved, "
                  + "EXISTS(SELECT 1 FROM trufynd.reports r2 WHERE r2.user_id = ? AND r2.listing_uid = l.uid) AS reported";
        if (userId != null) { args.add(userId); args.add(userId); }
        args.add(uid);

        String sql = "SELECT " + SqlQueries.DETAIL_COLUMNS + ", " + savedSelect
                + " FROM trufynd.listings l LEFT JOIN trufynd.listing_scores ls ON ls.listing_uid = l.uid"
                + " WHERE l.uid = ?";
        List<Map<String, Object>> rows = jdbc.queryForList(sql, args.toArray());
        if (rows.isEmpty()) return null;

        Map<String, Object> row = rows.get(0);
        Map<String, Object> listing = mapper.toListing(row, true);
        listing.put("seller", sellerFor(row));
        int openReports = mapper.intVal(row.get("open_reports"), 0);
        listing.put("openReports", openReports);
        listing.put("reportsByReason", JsonUtil.map(row.get("reports_by_reason")));
        listing.put("similar", List.of());

        List<Map<String, Object>> history = new ArrayList<>();
        Object sourceDate = row.get("source_created_at") != null ? row.get("source_created_at") : row.get("first_seen");
        if (sourceDate != null) {
            history.add(Map.of("date", mapper.date(sourceDate), "price", mapper.dbl(row.get("price")),
                    "label", "Listed on marketplace", "type", "listed"));
        }
        if (row.get("last_seen") != null) {
            history.add(Map.of("date", mapper.date(row.get("last_seen")), "price", mapper.dbl(row.get("price")),
                    "label", "Last checked by Trufynd", "type", "checked"));
        }
        listing.put("priceHistory", history);
        listing.put("trackedSince", mapper.date(row.get("first_seen")));
        listing.put("lastChecked", mapper.date(row.get("last_seen")));
        return listing;
    }

    public List<Map<String, Object>> similar(String uid) {
        List<Map<String, Object>> base = jdbc.queryForList(
                "SELECT category_slug, price FROM trufynd.listings WHERE uid = ?", uid);
        if (base.isEmpty()) return List.of();
        String slug = String.valueOf(base.get(0).get("category_slug"));
        double price = mapper.num(base.get(0).get("price"), 0);
        String sql = "SELECT " + SqlQueries.cardColumns("l") + ", ls.score, ls.band, ls.factors::text AS factors, ls.computed_at, false AS saved"
                + " FROM trufynd.listings l LEFT JOIN trufynd.listing_scores ls ON ls.listing_uid = l.uid"
                + " WHERE l.uid <> ? AND l.category_slug = ? AND l.price BETWEEN ? AND ?"
                + " ORDER BY abs(l.price - ?) ASC, ls.score DESC NULLS LAST LIMIT 4";
        return jdbc.queryForList(sql, uid, slug, price * 0.6, price * 1.6, price)
                .stream().map(r -> mapper.toListing(r, false)).toList();
    }

    public Map<String, Object> card(String uid) {
        String sql = "SELECT " + SqlQueries.cardColumns("l") + ", ls.score, ls.band, ls.factors::text AS factors, ls.computed_at, false AS saved"
                + " FROM trufynd.listings l LEFT JOIN trufynd.listing_scores ls ON ls.listing_uid = l.uid WHERE l.uid = ?";
        List<Map<String, Object>> rows = jdbc.queryForList(sql, uid);
        return rows.isEmpty() ? null : mapper.toListing(rows.get(0), false);
    }

    public List<Map<String, Object>> cards(List<String> uids) {
        if (uids.isEmpty()) return List.of();
        String placeholders = String.join(",", java.util.Collections.nCopies(uids.size(), "?"));
        String sql = "SELECT " + SqlQueries.cardColumns("l") + ", ls.score, ls.band, ls.factors::text AS factors, ls.computed_at, false AS saved"
                + " FROM trufynd.listings l LEFT JOIN trufynd.listing_scores ls ON ls.listing_uid = l.uid"
                + " WHERE l.uid IN (" + placeholders + ")";
        return jdbc.queryForList(sql, uids.toArray()).stream().map(r -> mapper.toListing(r, false)).toList();
    }

    private Map<String, Object> sellerFor(Map<String, Object> row) {
        String agency = mapper.str(row, "agency_name");
        String contact = mapper.str(row, "contact_name");
        List<Map<String, Object>> seller = jdbc.queryForList("""
                SELECT s.id, s.source, s.name, s.agency_name, s.seller_type, s.rating, s.review_count,
                       s.is_verified, s.city, s.member_since, s.active_ad_count, s.is_phone_visible,
                       st.score AS trust_score, st.confidence AS trust_confidence, st.components::text AS trust_components
                FROM sellers s LEFT JOIN seller_trust_latest st ON st.seller_id = s.id
                WHERE (lower(coalesce(s.agency_name,'')) = lower(?) AND ? <> '')
                   OR (lower(s.name) = lower(?) AND ? <> '')
                ORDER BY st.score DESC NULLS LAST LIMIT 1
                """, agency, agency, contact, contact);

        if (seller.isEmpty()) {
            List<String> variants = variants(row.get("phones"));
            if (!variants.isEmpty()) {
                StringBuilder where = new StringBuilder();
                List<Object> args = new ArrayList<>();
                for (String variant : variants) {
                    if (!where.isEmpty()) where.append(" OR ");
                    where.append("s.phones::text LIKE ?");
                    args.add("%" + variant + "%");
                }
                seller = jdbc.queryForList("""
                        SELECT s.id, s.source, s.name, s.agency_name, s.seller_type, s.rating, s.review_count,
                               s.is_verified, s.city, s.member_since, s.active_ad_count, s.is_phone_visible,
                               st.score AS trust_score, st.confidence AS trust_confidence, st.components::text AS trust_components
                        FROM sellers s LEFT JOIN seller_trust_latest st ON st.seller_id = s.id
                        WHERE """ + " " + where + " ORDER BY st.score DESC NULLS LAST LIMIT 1", args.toArray());
            }
        }

        Map<String, Object> s = seller.isEmpty() ? Map.of() : seller.get(0);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("sellerId", s.get("id"));
        out.put("name", s.get("name") != null ? s.get("name") : (!agency.isBlank() ? agency : (!contact.isBlank() ? contact : "Seller on marketplace")));
        out.put("agencyName", s.get("agency_name") != null ? s.get("agency_name") : (agency.isBlank() ? null : agency));
        out.put("sellerType", s.get("seller_type") != null ? s.get("seller_type") : (agency.isBlank() ? "individual" : "dealer"));
        out.put("source", s.get("source") != null ? s.get("source") : mapper.str(row, "source"));
        out.put("rating", s.get("rating") != null ? mapper.dbl(s.get("rating")) : null);
        out.put("reviewCount", s.get("review_count") != null ? mapper.intVal(s.get("review_count"), 0) : 0);
        out.put("marketplaceVerified", mapper.bool(s.get("is_verified")) || mapper.bool(row.get("is_verified")));
        out.put("trustScore", s.get("trust_score") != null ? mapper.dbl(s.get("trust_score")) : null);
        out.put("trustConfidence", s.get("trust_confidence") != null ? mapper.dbl(s.get("trust_confidence")) : null);
        out.put("trustComponents", s.get("trust_components") != null ? JsonUtil.map(s.get("trust_components")) : null);
        out.put("city", s.get("city") != null ? s.get("city") : mapper.str(row, "city"));
        out.put("memberSince", mapper.date(s.get("member_since")));
        out.put("activeAds", s.get("active_ad_count"));
        out.put("phones", mapper.phones(row.get("phones")));
        return out;
    }

    private List<String> variants(Object phonesJson) {
        Set<String> variants = new LinkedHashSet<>();
        for (Map<String, Object> phone : JsonUtil.listOfMaps(phonesJson)) {
            String number = String.valueOf(phone.getOrDefault("number", "")).replaceAll("[\\s-]", "");
            if (number.isBlank()) continue;
            variants.add(number);
            if (number.startsWith("+92")) variants.add("0" + number.substring(3));
            if (number.startsWith("92")) variants.add("0" + number.substring(2));
            if (number.startsWith("0")) variants.add("+92" + number.substring(1));
        }
        return new ArrayList<>(variants);
    }

    private int parseInt(String value, int fallback) {
        try { return Integer.parseInt(value); } catch (Exception e) { return fallback; }
    }

    private Integer parseIntOrNull(String value) {
        try { return value == null || value.isBlank() ? null : Integer.parseInt(value); } catch (Exception e) { return null; }
    }

    private Double parseDouble(String value) {
        try { return value == null || value.isBlank() ? null : Double.parseDouble(value); } catch (Exception e) { return null; }
    }

    private String trim(String value) { return value == null ? "" : value.trim(); }
}
