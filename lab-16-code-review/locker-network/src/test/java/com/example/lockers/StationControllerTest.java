package com.example.lockers;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@Transactional
class StationControllerTest {

    @Autowired
    private StationController controller;
    @Autowired
    private StationRepository stations;
    @Autowired
    private LockerRepository lockers;

    @Test
    void listsTheLockersOfAStationByNumber() {
        Station station = stations.save(new Station("Harbour"));
        lockers.save(new Locker(station, 2));
        lockers.save(new Locker(station, 1));

        assertThat(controller.lockers(station.getId())).extracting(StationController.LockerView::number).containsExactly(1, 2);
    }
}
