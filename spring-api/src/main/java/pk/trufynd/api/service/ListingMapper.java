package pk.trufynd.api.service;

import pk.trufynd.api.util.Categories;
import pk.trufynd.api.util.Images;
import pk.trufynd.api.util.JsonUtil;
import org.springframework.stereotype.Service;

import java.sql.Timestamp;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
public class ListingMapper {
    private static final Map<String, String> BAND_LABEL = Map.of("safe", "Safe", "caution", "Caution", "high", "High risk");
    private static final Map<String, String> BAND_TONE = Map.of("safe", "safe", "caution", "caution", "high", "high");

    public Map<String, Object> toListing(Map<String, Object> row, boolean detail) {
        String slug = str(row, "category_slug");
        String categoryName = str(row, "category_name");
        String group = Categories.group(slug, categoryName);
        String uid = str(row, "uid");
        String source = str(row, "source");

        Map<String, Object> attrs = JsonUtil.map(row.get(detail ? "attrs" : "car_attrs"));
        List<String> rawImages = imageUrls(row.get("images"));
        String coverUrl = str(row, "cover_url");
        if (rawImages.isEmpty() && !coverUrl.isBlank()) rawImages = List.of(coverUrl);
        int imageCount = intVal(row.get("image_count"), rawImages.size());

        Images.Resolved resolved = Images.resolve(source, group, uid, rawImages, detail ? 8 : 1);
        List<Map<String, Object>> factors = factors(row.get("factors"));
        int score = intVal(row.get("score"), 50);
        String band = str(row, "band");
        if (band.isBlank()) band = score >= 70 ? "safe" : score >= 40 ? "caution" : "high";

        Double area = dbl(row.get("area"));
        String areaLabel = formatArea(area, group);

        List<Map<String, Object>> specs = new ArrayList<>();
        Map<String, Object> car = null;
        if ("cars".equals(group)) {
            car = carDetails(attrs);
            addSpec(specs, "Year", car.get("year"));
            if (car.get("mileageKm") != null) addSpec(specs, "Mileage", String.format("%,d km", ((Number) car.get("mileageKm")).longValue()));
            if (car.get("engineCc") != null) addSpec(specs, "Engine", car.get("engineCc") + " cc");
            addSpec(specs, "Fuel", car.get("fuel"));
            addSpec(specs, "Transmission", car.get("transmission"));
        } else {
            if (row.get("rooms") != null) addSpec(specs, "Bedrooms", row.get("rooms"));
            if (row.get("baths") != null) addSpec(specs, "Bathrooms", row.get("baths"));
            addSpec(specs, "Area", areaLabel);
            addSpec(specs, "Type", categoryName);
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("uid", uid);
        out.put("source", source);
        out.put("sourceLabel", str(row, "source_label"));
        out.put("sourceAdId", str(row, "source_ad_id"));
        out.put("url", str(row, "url"));
        out.put("title", str(row, "title"));
        out.put("summary", stripHtml(str(row, "summary")));
        if (detail) out.put("description", stripHtml(str(row, "description")));
        out.put("price", dbl(row.get("price")) == null ? 0 : dbl(row.get("price")));
        out.put("currency", "PKR");
        out.put("purpose", str(row, "purpose"));
        out.put("categorySlug", slug);
        out.put("categoryName", categoryName);
        out.put("group", group);
        out.put("groupLabel", groupLabel(group));
        out.put("city", str(row, "city"));
        out.put("location", str(row, "location"));
        out.put("lat", dbl(row.get("lat")));
        out.put("lng", dbl(row.get("lng")));
        out.put("area", area);
        out.put("areaLabel", areaLabel);
        out.put("rooms", row.get("rooms"));
        out.put("baths", row.get("baths"));
        out.put("specs", specs);
        out.put("car", car);
        out.put("imageCount", imageCount);
        out.put("representativeImages", resolved.representative());
        out.put("imageNote", resolved.note());
        out.put("images", resolved.images());
        out.put("cover", resolved.images().isEmpty() ? Images.fallbackCover(group) : resolved.images().get(0));
        out.put("isVerified", bool(row.get("is_verified")));
        out.put("sellerName", blankToNull(str(row, "contact_name")));
        out.put("agencyName", blankToNull(str(row, "agency_name")));
        out.put("score", score);
        out.put("band", band);
        out.put("bandLabel", BAND_LABEL.getOrDefault(band, "Caution"));
        out.put("bandTone", BAND_TONE.getOrDefault(band, "caution"));
        out.put("factors", factors);
        out.put("topReason", topReason(factors, score));
        out.put("firstSeen", date(row.get("first_seen")));
        out.put("lastSeen", date(row.get("last_seen")));
        out.put("sourceCreatedAt", date(row.get("source_created_at")));
        out.put("sourceUpdatedAt", date(row.get("source_updated_at")));
        out.put("saved", bool(row.get("saved")));
        out.put("reported", bool(row.get("reported")));
        if (detail) out.put("phones", phones(row.get("phones")));
        if (row.get("open_reports") != null) out.put("openReports", intVal(row.get("open_reports"), 0));
        if (detail) out.put("reportsByReason", JsonUtil.map(row.get("reports_by_reason")));
        if (detail) out.put("similar", List.of());
        return out;
    }

    public List<Map<String, Object>> factors(Object value) {
        return JsonUtil.listOfMaps(value);
    }

    public String topReason(List<Map<String, Object>> factors, int score) {
        if (factors.isEmpty()) return "Trust report is being prepared.";
        Map<String, Object> worst = factors.stream()
                .min(Comparator.comparingDouble(f -> ratio(f)))
                .orElse(factors.get(0));
        String status = String.valueOf(worst.get("status"));
        if ("bad".equals(status) || "warn".equals(status)) {
            return String.valueOf(worst.getOrDefault("reason", "This check needs a second look."));
        }
        return score >= 90
                ? "Top-tier trust score — all five checks look healthy."
                : "All five checks passed. Still inspect in person before paying.";
    }

    private double ratio(Map<String, Object> factor) {
        double points = num(factor.get("points"), 0);
        double max = num(factor.get("max"), 1);
        return max == 0 ? 0 : points / max;
    }

    private Map<String, Object> carDetails(Map<String, Object> attrs) {
        Map<String, Object> car = new LinkedHashMap<>();
        car.put("make", attrs.get("make") != null ? attrs.get("make") : attrs.get("brand"));
        car.put("model", attrs.get("model"));
        car.put("year", attrs.get("year"));
        car.put("mileageKm", attrs.get("mileage_km"));
        car.put("engineCc", attrs.get("engine_cc"));
        car.put("fuel", attrs.get("fuel_type"));
        car.put("transmission", attrs.get("transmission"));
        car.put("condition", attrs.get("condition"));
        return car;
    }

    private void addSpec(List<Map<String, Object>> specs, String label, Object value) {
        if (value == null || String.valueOf(value).isBlank() || "null".equals(String.valueOf(value))) return;
        specs.add(Map.of("label", label, "value", value));
    }

    private List<String> imageUrls(Object value) {
        List<Map<String, Object>> items = JsonUtil.listOfMaps(value);
        List<String> urls = new ArrayList<>();
        for (Map<String, Object> item : items) {
            Object url = item.get("url");
            if (url != null && !String.valueOf(url).isBlank()) urls.add(String.valueOf(url));
        }
        return urls;
    }

    public List<Map<String, Object>> phones(Object value) {
        List<Map<String, Object>> out = new ArrayList<>();
        for (Map<String, Object> item : JsonUtil.listOfMaps(value)) {
            Map<String, Object> phone = new LinkedHashMap<>();
            phone.put("kind", item.getOrDefault("kind", "phone"));
            phone.put("masked", maskPhone(String.valueOf(item.getOrDefault("number", ""))));
            out.add(phone);
        }
        return out;
    }

    public String maskPhone(String value) {
        String digits = value.replaceAll("\\D", "");
        if (digits.length() < 6) return "Hidden";
        String local = digits.startsWith("92") ? "0" + digits.substring(2) : digits;
        return local.substring(0, 4) + " ··· ··· " + local.substring(local.length() - 3);
    }

    public String formatArea(Double area, String group) {
        if (area == null || area <= 0 || "cars".equals(group)) return null;
        if ("plots".equals(group) || "houses".equals(group)) {
            double marla = area / 25.2929;
            if (marla >= 20) return round(marla / 20, 2) + " Kanal";
            return round(marla, 1) + " Marla";
        }
        return String.format("%,d sqft", Math.round(area * 10.7639));
    }

    private String groupLabel(String group) {
        return switch (group) {
            case "houses" -> "Houses";
            case "flats" -> "Flats & apartments";
            case "plots" -> "Plots & land";
            case "commercial" -> "Commercial";
            case "cars" -> "Cars";
            default -> "Property";
        };
    }

    public static String stripHtml(String value) {
        if (value == null) return "";
        return value.replaceAll("(?i)<br\\s*/?>", " ")
                .replaceAll("<[^>]*>", " ")
                .replace("&nbsp;", " ")
                .replace("&amp;", "&")
                .replace("&quot;", "\"")
                .replace("&#39;", "'")
                .replaceAll("\\s+", " ")
                .trim();
    }

    public String date(Object value) {
        if (value == null) return null;
        if (value instanceof OffsetDateTime odt) return odt.toInstant().toString();
        if (value instanceof Timestamp ts) return ts.toInstant().toString();
        if (value instanceof java.util.Date d) return d.toInstant().toString();
        return value.toString();
    }

    public String str(Map<String, Object> row, String key) {
        Object value = row.get(key);
        return value == null ? "" : value.toString();
    }

    public Integer intVal(Object value, Integer fallback) {
        if (value == null) return fallback;
        if (value instanceof Number n) return n.intValue();
        try {
            return Integer.parseInt(value.toString());
        } catch (Exception e) {
            return fallback;
        }
    }

    public Double dbl(Object value) {
        if (value == null) return null;
        if (value instanceof Number n) return n.doubleValue();
        try {
            return Double.parseDouble(value.toString());
        } catch (Exception e) {
            return null;
        }
    }

    public double num(Object value, double fallback) {
        Double d = dbl(value);
        return d == null ? fallback : d;
    }

    public boolean bool(Object value) {
        if (value == null) return false;
        if (value instanceof Boolean b) return b;
        return "true".equalsIgnoreCase(value.toString()) || "t".equalsIgnoreCase(value.toString());
    }

    private String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value;
    }

    private double round(double value, int places) {
        double factor = Math.pow(10, places);
        return Math.round(value * factor) / factor;
    }
}
