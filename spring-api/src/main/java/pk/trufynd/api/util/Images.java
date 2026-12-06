package pk.trufynd.api.util;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

public final class Images {
    private Images() {}

    private static final Map<String, List<String>> FALLBACKS = Map.of(
            "houses", List.of("house-1", "house-2", "interior-1", "house-3", "interior-2", "house-4",
                    "interior-3", "house-5", "interior-4", "house-6", "interior-5", "house-7", "interior-6", "house-8"),
            "flats", List.of("flat-1", "interior-1", "flat-2", "interior-4", "flat-3", "interior-2", "flat-4", "interior-5", "interior-3", "interior-6"),
            "plots", List.of("plot-1", "plot-2", "plot-5", "plot-3", "plot-7", "house-1", "house-3", "house-5"),
            "commercial", List.of("commercial-1", "commercial-2", "interior-1", "commercial-3", "commercial-4", "interior-3"),
            "cars", List.of("car-1", "car-2", "car-3", "car-4", "car-5", "car-6"),
            "rent", List.of("interior-1", "flat-4", "interior-2", "interior-3", "flat-1", "interior-6", "flat-2", "interior-4"),
            "property", List.of("house-1", "plot-1", "flat-1", "interior-1", "commercial-1", "house-2")
    );

    public record Resolved(List<String> images, boolean representative, String note) {}

    public static Resolved resolve(String source, String group, String uid, List<String> actual, int limit) {
        if ("zameen".equals(source) || actual == null || actual.isEmpty()) {
            int count = Math.max(1, Math.min(limit, actual == null || actual.isEmpty() ? 5 : actual.size()));
            String note = "zameen".equals(source)
                    ? "Zameen-hosted photos are protected by the source site. Representative photos are shown for layout."
                    : "No photos were supplied by the source. Representative photo shown.";
            return new Resolved(fallback(group, uid, count), true, note);
        }
        List<String> images = actual.stream().limit(limit).toList();
        return new Resolved(images, false, null);
    }

    public static List<String> fallback(String group, String seed, int count) {
        List<String> pool = FALLBACKS.getOrDefault(group == null ? "property" : group, FALLBACKS.get("property"));
        int start = Math.floorMod(seed == null ? 0 : seed.hashCode(), pool.size());
        List<String> out = new ArrayList<>();
        Set<Integer> used = new LinkedHashSet<>();
        int index = start;
        for (int i = 0; i < count; i++) {
            int guard = 0;
            while (used.contains(index) && guard < pool.size()) {
                index = (index + 1) % pool.size();
                guard++;
            }
            used.add(index);
            out.add("/img/" + pool.get(index) + ".jpg");
            index = (index + 3) % pool.size();
        }
        return out;
    }

    public static String fallbackCover(String group) {
        List<String> pool = FALLBACKS.getOrDefault(group == null ? "property" : group, FALLBACKS.get("property"));
        return "/img/" + pool.get(0) + ".jpg";
    }
}
