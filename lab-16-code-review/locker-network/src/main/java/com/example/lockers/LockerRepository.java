package com.example.lockers;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface LockerRepository extends JpaRepository<Locker, Long> {

    List<Locker> findByStationIdOrderByNumber(long stationId);
}
