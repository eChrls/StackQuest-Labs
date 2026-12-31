package com.example.lab4.dto;

import java.util.UUID;

public record SupportRequestView(UUID id, String priority, String status) {
}
