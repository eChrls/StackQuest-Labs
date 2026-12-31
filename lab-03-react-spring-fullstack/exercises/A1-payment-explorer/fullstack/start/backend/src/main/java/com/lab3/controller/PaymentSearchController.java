package com.lab3.controller;

import com.lab3.dto.PaymentDto;
import com.lab3.mapper.PaymentMapper;
import com.lab3.repository.PaymentRepository;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** Payments of every merchant, for the explorer. */
@RestController
@RequestMapping("/api/payments")
public class PaymentSearchController {
    private final PaymentRepository payments;
    private final PaymentMapper mapper;

    public PaymentSearchController(PaymentRepository payments, PaymentMapper mapper) {
        this.payments = payments;
        this.mapper = mapper;
    }

    @GetMapping
    public List<PaymentDto> search() {
        return payments.findAll(Sort.by(Sort.Direction.DESC, "createdAt")).stream().map(mapper::toDto).toList();
    }
}
