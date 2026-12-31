package com.example.lockers;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** The gateway in front of the service checks who calls: couriers and the control room. */
@RestController
@RequestMapping("/stations")
public class StationController {

    private final LockerRepository lockers;

    public StationController(LockerRepository lockers) {
        this.lockers = lockers;
    }

    public record LockerView(int number, boolean occupied) {
    }

    @GetMapping("/{id}/lockers")
    public List<LockerView> lockers(@PathVariable long id) {
        return lockers.findByStationIdOrderByNumber(id).stream()
                .map(locker -> new LockerView(locker.getNumber(), locker.isOccupied()))
                .toList();
    }
}
