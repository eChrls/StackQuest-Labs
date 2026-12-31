package com.lab3;

import jakarta.persistence.EntityManagerFactory;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.lessThanOrEqualTo;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "spring.jpa.properties.hibernate.generate_statistics=true")
@AutoConfigureMockMvc
class PaymentSearchTest {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate db;
    @Autowired EntityManagerFactory factory;

    // Own merchant, dated in the future so that it comes first when nothing is filtered.
    @BeforeEach void payments() {
        remove();
        db.update("INSERT INTO merchant VALUES ('A1T', 'Search Test', true)");
        add(1, "CAPTURED", "2031-01-03T10:00:00Z", "Invoice March");
        add(2, "CAPTURED", "2031-01-02T10:00:00Z", "invoice April");
        add(3, "PENDING", "2031-01-02T10:00:00Z", "Invoice May");
        add(4, "CAPTURED", "2031-01-02T10:00:00Z", "50% off");
        add(5, "CAPTURED", "2031-01-01T10:00:00Z", "5000 off");
    }

    @AfterEach void remove() {
        db.update("DELETE FROM payment WHERE merchant_id = 'A1T'");
        db.update("DELETE FROM merchant WHERE id = 'A1T'");
    }

    private void add(int n, String state, String at, String description) {
        db.update("INSERT INTO payment VALUES (?::uuid, 'A1T', ?, ?, ?::timestamptz, ?)", id(n), n, state, at, description);
    }

    private static String id(int n) { return "00000000-0000-0000-00a1-00000000000" + n; }

    private ResultActions search(String... params) throws Exception {
        var request = get("/api/payments");
        for (int i = 0; i < params.length; i += 2) request.param(params[i], params[i + 1]);
        return mvc.perform(request).andExpect(status().isOk());
    }

    private int total() { return db.queryForObject("SELECT count(*) FROM payment", Integer.class); }

    @Test void answersTheFirstTwentyByDefault() throws Exception {
        search().andExpect(jsonPath("$.content", hasSize(20)))
                .andExpect(jsonPath("$.page").value(0))
                .andExpect(jsonPath("$.size").value(20))
                .andExpect(jsonPath("$.totalElements").value(total()))
                .andExpect(jsonPath("$.totalPages").value((total() + 19) / 20));
    }

    @Test void ordersNewestFirstAndThenByIdWithoutGapsBetweenPages() throws Exception {
        search("merchantId", "A1T", "size", "2").andExpect(jsonPath("$.content[*].id", contains(id(1), id(4))));
        search("merchantId", "A1T", "size", "2", "page", "1").andExpect(jsonPath("$.content[*].id", contains(id(3), id(2))));
        search("merchantId", "A1T", "size", "2", "page", "2").andExpect(jsonPath("$.content[*].id", contains(id(5))));
    }

    @Test void combinesTheFilters() throws Exception {
        search("merchantId", "A1T", "status", "CAPTURED", "q", "INVOICE")
                .andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.content[*].id", contains(id(1), id(2))));
    }

    @Test void takesTheTextLiterally() throws Exception {
        search("merchantId", "A1T", "q", "50%").andExpect(jsonPath("$.content[*].id", contains(id(4))));
        search("merchantId", "A1T", "q", "_").andExpect(jsonPath("$.totalElements").value(0));
    }

    @Test void neverAnswersMoreThanAHundred() throws Exception {
        search("size", "100000").andExpect(jsonPath("$.content", hasSize(lessThanOrEqualTo(100))));
    }

    @Test void readsFromTheDatabaseOnlyWhatItAnswers() throws Exception {
        Statistics statistics = factory.unwrap(SessionFactory.class).getStatistics();
        statistics.clear();

        search("size", "20");

        assertTrue(statistics.getEntityLoadCount() <= 40, "entities loaded for 20 rows: " + statistics.getEntityLoadCount());
        assertTrue(statistics.getPrepareStatementCount() <= 4, "statements for one page: " + statistics.getPrepareStatementCount());
    }
}
