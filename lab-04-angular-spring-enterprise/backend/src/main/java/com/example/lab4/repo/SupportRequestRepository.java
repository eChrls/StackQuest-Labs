package com.example.lab4.repo;

import com.example.lab4.domain.SupportRequest;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SupportRequestRepository extends JpaRepository<SupportRequest, UUID> {
}
