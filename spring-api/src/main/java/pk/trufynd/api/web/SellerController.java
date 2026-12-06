package pk.trufynd.api.web;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import pk.trufynd.api.service.SellerService;

import java.util.Map;

@RestController
@RequestMapping("/api/sellers")
public class SellerController {
    private final SellerService service;

    public SellerController(SellerService service) {
        this.service = service;
    }

    @GetMapping("/{id}")
    public Map<String, Object> profile(@PathVariable long id) {
        Map<String, Object> profile = service.profile(id);
        if (profile == null) throw new org.springframework.web.server.ResponseStatusException(
                org.springframework.http.HttpStatus.NOT_FOUND, "Seller not found.");
        return profile;
    }
}
