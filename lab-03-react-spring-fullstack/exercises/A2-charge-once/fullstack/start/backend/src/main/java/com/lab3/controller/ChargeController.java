package com.lab3.controller;

import com.lab3.service.ChargeService;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
public class ChargeController {
    private final ChargeService service;

    public ChargeController(ChargeService service) {
        this.service = service;
    }

    @PostMapping("/api/payments/{id}/charge")
    public ChargeService.Charge charge(@PathVariable UUID id) {
        return service.charge(id);
    }
}
