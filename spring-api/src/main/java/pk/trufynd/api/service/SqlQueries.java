package pk.trufynd.api.service;

public final class SqlQueries {
    private SqlQueries() {}

    public static String cardColumns(String alias) {
        return alias + ".uid, " + alias + ".source, " + alias + ".source_label, " + alias + ".source_ad_id, "
                + alias + ".url, " + alias + ".title, " + alias + ".summary, " + alias + ".price, " + alias + ".purpose, "
                + alias + ".category_slug, " + alias + ".category_name, " + alias + ".city, " + alias + ".location, "
                + alias + ".lat, " + alias + ".lng, " + alias + ".area, " + alias + ".rooms, " + alias + ".baths, "
                + alias + ".image_count, " + alias + ".contact_name, " + alias + ".agency_name, "
                + alias + ".is_verified, " + alias + ".first_seen, " + alias + ".last_seen, "
                + "coalesce(" + alias + ".images->0->>'url', '') AS cover_url, "
                + "CASE WHEN " + alias + ".category_slug IN ('used-cars','cars','vehicles') THEN jsonb_build_object("
                + "'make', " + alias + ".attrs->'make', 'brand', " + alias + ".attrs->'brand', "
                + "'model', " + alias + ".attrs->'model', 'year', " + alias + ".attrs->'year', "
                + "'mileage_km', " + alias + ".attrs->'mileage_km', 'engine_cc', " + alias + ".attrs->'engine_cc', "
                + "'fuel_type', " + alias + ".attrs->'fuel_type', 'transmission', " + alias + ".attrs->'transmission'"
                + ") ELSE '{}'::jsonb END::text AS car_attrs";
    }

    public static final String DETAIL_COLUMNS = """
            l.uid, l.source, l.source_label, l.source_ad_id, l.url, l.title, l.summary,
            left(l.description, 1600) AS description, l.price, l.purpose, l.category_slug, l.category_name,
            l.city, l.location, l.lat, l.lng, l.area, l.rooms, l.baths, l.images::text AS images,
            l.image_count, l.contact_name, l.agency_name, l.is_verified, l.phones::text AS phones,
            l.first_seen, l.last_seen, l.attrs::text AS attrs, l.source_created_at, l.source_updated_at,
            l.detail_fetched_at, ls.score, ls.band, ls.factors::text AS factors, ls.computed_at,
            (SELECT count(*)::int FROM trufynd.reports r WHERE r.listing_uid = l.uid AND r.status = 'open') AS open_reports,
            (SELECT coalesce(jsonb_object_agg(reason, c), '{}'::jsonb)
             FROM (SELECT reason, count(*)::int AS c FROM trufynd.reports
                   WHERE listing_uid = l.uid AND status = 'open' GROUP BY reason) rr)::text AS reports_by_reason
            """;
}
