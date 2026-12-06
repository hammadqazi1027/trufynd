package pk.trufynd.api.util;

import java.util.List;
import java.util.Map;

public final class Categories {
    private Categories() {}

    public static final Map<String, List<String>> GROUPS = Map.of(
            "houses", List.of("Houses_Property", "Farm_Houses", "Penthouse", "Upper_Portions", "Lower_Portions", "Rooms"),
            "flats", List.of("Flats_Apartments", "Penthouse", "Upper_Portions"),
            "plots", List.of("Residential_Plots", "Commercial_Plots", "Plot_Files", "Plot_Forms", "Agricultural_Land", "Industrial_Land"),
            "commercial", List.of("Retail_Shops", "Offices", "Buildings", "Warehouses", "Factories", "Other_Commercial_Properties"),
            "cars", List.of("used-cars", "cars", "vehicles")
    );

    public static final List<String> CITIES = List.of(
            "Islamabad", "Rawalpindi", "Lahore", "Karachi", "Faisalabad", "Peshawar",
            "Multan", "Quetta", "Hyderabad", "Gujranwala", "Sialkot", "Bahawalpur",
            "Abbottabad", "Mardan", "Sargodha", "Taxila"
    );

    public static String group(String slug, String name) {
        String s = slug == null ? "" : slug;
        String n = name == null ? "" : name.toLowerCase();
        if (s.contains("used-cars") || s.equals("cars") || s.equals("vehicles")) return "cars";
        if (GROUPS.get("houses").contains(s)) return "houses";
        if (GROUPS.get("flats").contains(s)) return "flats";
        if (GROUPS.get("plots").contains(s)) return "plots";
        if (GROUPS.get("commercial").contains(s)) return "commercial";
        if (n.contains("plot") || n.contains("land")) return "plots";
        if (n.contains("flat") || n.contains("apartment") || n.contains("penthouse")) return "flats";
        if (n.contains("house") || n.contains("home") || n.contains("portion") || n.contains("room")) return "houses";
        if (n.contains("shop") || n.contains("office") || n.contains("building") || n.contains("warehouse") || n.contains("factor")) return "commercial";
        return "property";
    }
}
