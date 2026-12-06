package pk.trufynd.api.util;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public final class JsonUtil {
    private static final ObjectMapper MAPPER = new ObjectMapper();

    private JsonUtil() {}

    public static JsonNode parse(String value) {
        if (value == null || value.isBlank()) return null;
        try {
            return MAPPER.readTree(value);
        } catch (Exception e) {
            return null;
        }
    }

    public static List<Map<String, Object>> listOfMaps(Object value) {
        if (value == null) return List.of();
        String raw = value.toString();
        JsonNode node = parse(raw);
        if (node == null || !node.isArray()) return List.of();
        List<Map<String, Object>> out = new ArrayList<>();
        for (JsonNode item : node) {
            if (item.isObject()) {
                @SuppressWarnings("unchecked")
                Map<String, Object> map = MAPPER.convertValue(item, LinkedHashMap.class);
                out.add(map);
            }
        }
        return out;
    }

    public static Map<String, Object> map(Object value) {
        if (value == null) return Map.of();
        JsonNode node = parse(value.toString());
        if (node == null || !node.isObject()) return Map.of();
        @SuppressWarnings("unchecked")
        Map<String, Object> map = MAPPER.convertValue(node, LinkedHashMap.class);
        return map;
    }

    public static String write(Object value) {
        try {
            return MAPPER.writeValueAsString(value);
        } catch (Exception e) {
            return "{}";
        }
    }

    public static String safe(String value) {
        return value == null ? "" : value;
    }
}
