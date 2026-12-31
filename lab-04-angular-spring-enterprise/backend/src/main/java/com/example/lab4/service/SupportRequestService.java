package com.example.lab4.service;

import com.example.lab4.domain.SupportRequest;
import com.example.lab4.dto.SupportRequestView;
import com.example.lab4.repo.SupportRequestRepository;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SupportRequestService {

    private final SupportRequestRepository requests;

    public SupportRequestService(SupportRequestRepository requests) {
        this.requests = requests;
    }

    @Transactional
    public SupportRequestView close(UUID id) {
        SupportRequest request = requests.findById(id).orElseThrow();
        if (!request.getPriority().equals("HIGH")) {
            request.setStatus("CLOSED");
        }
        return new SupportRequestView(request.getId(), request.getPriority(), request.getStatus());
    }
}
