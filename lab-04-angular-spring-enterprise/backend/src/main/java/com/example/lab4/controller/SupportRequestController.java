package com.example.lab4.controller;

import com.example.lab4.dto.SupportRequestView;
import com.example.lab4.service.SupportRequestService;
import java.util.UUID;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/support-requests")
public class SupportRequestController {

    private final SupportRequestService service;

    public SupportRequestController(SupportRequestService service) {
        this.service = service;
    }

    @PostMapping("/{id}/close")
    public SupportRequestView close(@PathVariable UUID id) {
        return service.close(id);
    }
}
