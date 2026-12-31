package com.example.lockers;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicLong;
import java.util.stream.IntStream;

import jakarta.persistence.EntityManagerFactory;
import org.hibernate.SessionFactory;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.support.TransactionTemplate;

/** problem_N fails with the change and passes with step N of the guide. The rest always pass. */
@SpringBootTest(properties = "spring.jpa.properties.hibernate.generate_statistics=true")
@AutoConfigureMockMvc
class ProofTest {

    @Autowired DeliveryService deliveries;
    @Autowired ExpiryJob job;
    @Autowired StationRepository stations;
    @Autowired LockerRepository lockers;
    @Autowired JdbcTemplate jdbc;
    @Autowired TransactionTemplate transaction;
    @Autowired EntityManagerFactory entities;
    @Autowired MockMvc http;
    @MockitoBean SmsSender sms;

    @BeforeEach
    @AfterEach
    void clean() {
        jdbc.execute("TRUNCATE parcels, lockers, stations");
    }

    private long station(int size) {
        Station station = stations.save(new Station("Harbour"));
        IntStream.rangeClosed(1, size).forEach(n -> lockers.save(new Locker(station, n)));
        return station.getId();
    }

    private void age(Duration time) {
        jdbc.update("UPDATE parcels SET delivered_at = ?", Timestamp.from(Instant.now().minus(time)));
    }

    private int number(String sql) {
        return jdbc.queryForObject(sql, Integer.class);
    }

    private int occupied() {
        return number("SELECT count(*) FROM lockers WHERE occupied");
    }

    @Test
    void problem_1_parcels_at_the_same_moment_take_different_lockers() {
        long id = station(3);
        doAnswer(call -> {
            Thread.sleep(500);
            return null;
        }).when(sms).send(anyString(), anyString());

        try (var threads = Executors.newFixedThreadPool(3)) {
            for (int n = 1; n <= 3; n++) {
                String tracking = "TRACK-" + n;
                threads.submit(() -> deliveries.deliver(id, tracking, "600000001"));
            }
        }

        assertThat(number("SELECT count(*) FROM parcels")).isEqualTo(3);
        assertThat(number("SELECT count(DISTINCT locker_id) FROM parcels")).isEqualTo(3);
    }

    @Test
    void problem_2_the_job_frees_the_locker_of_a_forgotten_parcel() {
        deliveries.deliver(station(1), "TRACK-1", "600000001");
        age(Duration.ofDays(10));

        job.giveBackExpired();

        assertThat(occupied()).isZero();
    }

    @Test
    void problem_3_the_courier_does_not_receive_the_code() throws Exception {
        String body = http.perform(post("/stations/{id}/parcels", station(1)).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tracking\":\"TRACK-1\",\"phone\":\"600000001\"}"))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();

        String code = jdbc.queryForObject("SELECT pickup_code FROM parcels", String.class);
        assertThat(body).contains("TRACK-1").doesNotContain(code);
    }

    @Test
    void problem_4_the_delivery_is_saved_when_the_message_goes_out() {
        AtomicLong saved = new AtomicLong(-1);
        doAnswer(call -> {
            // Another thread has its own connection: it sees only what has been committed.
            saved.set(CompletableFuture.supplyAsync(() -> number("SELECT count(*) FROM parcels")).join());
            return null;
        }).when(sms).send(anyString(), anyString());

        deliveries.deliver(station(1), "TRACK-1", "600000001");

        assertThat(saved).hasValue(1);
    }

    @Test
    void problem_4_a_failure_of_the_provider_does_not_undo_the_delivery() {
        long id = station(1);
        doAnswer(call -> {
            throw new IllegalStateException("The provider is down");
        }).when(sms).send(anyString(), anyString());

        try {
            deliveries.deliver(id, "TRACK-1", "600000001");
        } catch (IllegalStateException e) {
            // What matters is what is left in the database.
        }

        assertThat(occupied()).isEqualTo(1);
    }

    @Test
    void problem_5_a_parcel_goes_back_after_three_days() {
        deliveries.deliver(station(1), "TRACK-1", "600000001");
        age(Duration.ofDays(3).plusHours(1));

        // Inside a transaction, so that only the calculation of the time counts here.
        transaction.executeWithoutResult(tx -> job.giveBackExpired());

        assertThat(occupied()).isZero();
    }

    @Test
    void problem_6_the_map_does_the_same_queries_with_more_stations() {
        var statistics = entities.unwrap(SessionFactory.class).getStatistics();
        List<Long> queries = new ArrayList<>();
        for (int extra : new int[] {1, 5}) {
            IntStream.range(0, extra).forEach(n -> station(2));
            statistics.clear();
            deliveries.stations();
            queries.add(statistics.getPrepareStatementCount());
        }

        assertThat(queries.get(1)).isEqualTo(queries.get(0));
    }

    @Test
    void the_map_counts_all_the_lockers_and_the_free_ones() {
        long id = station(3);
        stations.save(new Station("Station without lockers yet"));
        deliveries.deliver(id, "TRACK-1", "600000001");

        assertThat(deliveries.stations()).extracting(s -> s.lockers() + "/" + s.free()).containsExactlyInAnyOrder("3/2", "0/0");
    }

    @Test
    void a_parcel_stays_until_its_time_is_over() {
        deliveries.deliver(station(1), "TRACK-1", "600000001");
        age(Duration.ofDays(3).minusHours(1));

        transaction.executeWithoutResult(tx -> job.giveBackExpired());

        assertThat(occupied()).isEqualTo(1);
    }

    @Test
    void a_full_station_takes_no_more_parcels() {
        long id = station(1);
        deliveries.deliver(id, "TRACK-1", "600000001");

        assertThatThrownBy(() -> deliveries.deliver(id, "TRACK-2", "600000002")).hasMessageContaining("No free lockers");
        verify(sms, never()).send(eq("600000002"), any());
    }
}
