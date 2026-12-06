package pk.trufynd.api.service;

import org.springframework.stereotype.Service;
import pk.trufynd.api.util.Categories;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class NlpParser {
    private static final Map<String, Long> UNITS = Map.ofEntries(
            Map.entry("crore", 10_000_000L), Map.entry("cr", 10_000_000L), Map.entry("karor", 10_000_000L),
            Map.entry("lakh", 100_000L), Map.entry("lac", 100_000L), Map.entry("lakhs", 100_000L),
            Map.entry("million", 1_000_000L), Map.entry("m", 1_000_000L), Map.entry("arab", 1_000_000_000L),
            Map.entry("thousand", 1_000L), Map.entry("hazar", 1_000L)
    );

    private record Category(String group, Pattern pattern, String label) {}

    private static final List<Category> CATEGORIES = List.of(
            new Category("cars", Pattern.compile("\\b(cars?|vehicles?|gaari|gari|ghari|gaadi)\\b", Pattern.CASE_INSENSITIVE), "Cars"),
            new Category("houses", Pattern.compile("\\b(houses?|homes?|makan|ghar|bungalows?|villas?|portions?)\\b", Pattern.CASE_INSENSITIVE), "Houses"),
            new Category("flats", Pattern.compile("\\b(flats?|apartments?|penthouses?|studios?)\\b", Pattern.CASE_INSENSITIVE), "Flats & apartments"),
            new Category("plots", Pattern.compile("\\b(plots?|lands?|zameen|marla|kanal)\\b", Pattern.CASE_INSENSITIVE), "Plots & land"),
            new Category("commercial", Pattern.compile("\\b(shops?|dukan|offices?|buildings?|warehouses?|factor(?:y|ies))\\b", Pattern.CASE_INSENSITIVE), "Commercial")
    );

    private static final List<String> LOCATIONS = List.of(
            "DHA", "Bahria", "Gulberg", "Johar Town", "Model Town", "Clifton", "Gulshan",
            "Faisal Town", "Satellite Town", "Blue Area", "Centaurus", "Faisal Hills", "Bani Gala"
    );

    public Map<String, Object> parse(String raw) {
        String original = raw == null ? "" : raw.trim();
        String text = " " + original + " ";
        Map<String, Object> filters = new LinkedHashMap<>();
        List<Map<String, Object>> chips = new ArrayList<>();
        if (original.isBlank()) {
            return result(filters, chips, "", 0, original);
        }

        Matcher range = Pattern.compile("(?i)\\b(?:between\\s+)?(\\d+(?:\\.\\d+)?)\\s*(crore|cr|lakh|lac|lakhs|million|arab|thousand|hazar)?\\s*(?:to|and|-)\\s*(\\d+(?:\\.\\d+)?)\\s*(crore|cr|lakh|lac|lakhs|million|arab|thousand|hazar)\\b").matcher(text);
        if (range.find()) {
            String unit = range.group(4) != null ? range.group(4) : range.group(2);
            Long min = amount(range.group(1), unit);
            Long max = amount(range.group(3), unit);
            if (min != null && max != null) {
                filters.put("minPrice", min);
                filters.put("maxPrice", max);
                chips.add(chip("price", moneyLabel(min) + " – " + moneyLabel(max)));
                text = cut(text, range.start(), range.end());
            }
        }

        if (!filters.containsKey("maxPrice")) {
            Matcher under = Pattern.compile("(?i)\\b(?:under|below|less than|upto|up to|max|maximum|budget|within|se kam|tak)\\s*(?:rs\\.?|pkr|₨)?\\s*(\\d+(?:\\.\\d+)?)\\s*(crore|cr|lakh|lac|lakhs|million|arab|thousand|hazar)?\\b").matcher(text);
            if (under.find()) {
                Long max = amount(under.group(1), under.group(2));
                if (max != null) {
                    filters.put("maxPrice", max);
                    chips.add(chip("price", "Under " + moneyLabel(max)));
                    text = cut(text, under.start(), under.end());
                }
            }
        }

        Matcher beds = Pattern.compile("(?i)\\b(\\d+)\\s*[-\\s]?\\s*(?:bed|beds|bedroom|bedrooms|bhk|kamre|kamray)\\b").matcher(text);
        if (beds.find()) {
            int n = Integer.parseInt(beds.group(1));
            if (n >= 1 && n <= 20) {
                filters.put("beds", n);
                chips.add(chip("beds", n + "+ beds"));
                text = cut(text, beds.start(), beds.end());
            }
        }

        Matcher rent = Pattern.compile("(?i)\\b(rent|rental|kiraya|kiraye|for rent)\\b").matcher(text);
        Matcher sale = Pattern.compile("(?i)\\b(sale|buy|purchase|kharid|kharidna|for sale)\\b").matcher(text);
        if (rent.find()) {
            filters.put("purpose", "for-rent");
            chips.add(chip("purpose", "For rent"));
            text = cut(text, rent.start(), rent.end());
        } else if (sale.find()) {
            filters.put("purpose", "for-sale");
            chips.add(chip("purpose", "For sale"));
            text = cut(text, sale.start(), sale.end());
        }

        for (Category cat : CATEGORIES) {
            Matcher m = cat.pattern().matcher(text);
            if (m.find()) {
                filters.put("group", cat.group());
                chips.add(chip("category", cat.label()));
                text = cut(text, m.start(), m.end());
                break;
            }
        }

        for (String city : Categories.CITIES) {
            Matcher m = Pattern.compile("(?i)\\b" + Pattern.quote(city) + "\\b").matcher(text);
            if (m.find()) {
                filters.put("city", city);
                chips.add(chip("city", city));
                text = cut(text, m.start(), m.end());
                break;
            }
        }

        Matcher sector = Pattern.compile("(?i)\\b([A-Z]{1,2})\\s?-\\s?(\\d{1,2}(?:\\s?/\\s?\\d)?)\\b").matcher(text);
        if (sector.find()) {
            String value = sector.group(1).toUpperCase(Locale.ROOT) + "-" + sector.group(2).replace(" ", "");
            filters.put("q", value);
            chips.add(chip("q", value));
            if (!filters.containsKey("city")) {
                filters.put("city", "Islamabad");
                chips.add(chip("city", "Islamabad"));
            }
            text = cut(text, sector.start(), sector.end());
        } else {
            for (String area : LOCATIONS) {
                Matcher m = Pattern.compile("(?i)\\b" + Pattern.quote(area) + "\\b").matcher(text);
                if (m.find()) {
                    filters.put("q", area);
                    chips.add(chip("q", area));
                    text = cut(text, m.start(), m.end());
                    break;
                }
            }
        }

        if (!filters.containsKey("q")) {
            String leftovers = text.replaceAll("[^\\p{L}\\p{N}\\s-]", " ").trim();
            List<String> words = new ArrayList<>();
            for (String word : leftovers.split("\\s+")) {
                if (!word.isBlank() && !STOP_WORDS.contains(word.toLowerCase(Locale.ROOT)) && !word.matches("\\d+")) {
                    words.add(word);
                }
            }
            if (!words.isEmpty()) {
                String q = String.join(" ", words.subList(0, Math.min(5, words.size())));
                filters.put("q", q);
                chips.add(chip("q", q));
            }
        }

        int found = filters.size();
        double confidence = Math.min(0.98, 0.35 + found * 0.14);
        return result(filters, chips, String.valueOf(filters.getOrDefault("q", "")), confidence, original);
    }

    private Map<String, Object> result(Map<String, Object> filters, List<Map<String, Object>> chips,
                                       String q, double confidence, String original) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("filters", filters);
        out.put("chips", chips);
        out.put("q", q);
        out.put("confidence", Math.round(confidence * 100) / 100.0);
        out.put("original", original);
        out.put("changed", true);
        return out;
    }

    private Map<String, Object> chip(String key, String label) {
        Map<String, Object> chip = new LinkedHashMap<>();
        chip.put("key", key);
        chip.put("label", label);
        return chip;
    }

    private Long amount(String number, String unit) {
        try {
            double n = Double.parseDouble(number);
            long multiplier = unit == null ? 1L : UNITS.getOrDefault(unit.toLowerCase(Locale.ROOT).replace(".", ""), 1L);
            return Math.round(n * multiplier);
        } catch (Exception e) {
            return null;
        }
    }

    private String moneyLabel(long value) {
        if (value >= 10_000_000) return "PKR " + trimNumber(value / 10_000_000.0) + " crore";
        if (value >= 100_000) return "PKR " + trimNumber(value / 100_000.0) + " lakh";
        return "PKR " + String.format("%,d", value);
    }

    private String trimNumber(double value) {
        String s = String.format(Locale.ROOT, "%.2f", value);
        s = s.replaceAll("0+$", "").replaceAll("\\.$", "");
        return s;
    }

    private String cut(String text, int start, int end) {
        return text.substring(0, start) + " " + text.substring(end);
    }

    private static final List<String> STOP_WORDS = List.of(
            "in", "for", "on", "at", "the", "a", "an", "with", "and", "or", "near", "me",
            "please", "show", "find", "looking", "want", "need", "under", "below", "price",
            "budget", "pakistan", "pkrs", "rs", "pkr", "ka", "ki", "ke", "main", "karachi",
            "lahore", "islamabad", "rawalpindi", "house", "home", "plot", "flat", "car",
            "cars", "gari", "gaari", "ghari", "zameen"
    );
}
