package com.lab3;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

// Real requests, with no transaction around them: the same conditions as the running application.
@SpringBootTest @AutoConfigureMockMvc
class MerchantNameTest {
    @Autowired MockMvc mvc;

    @Test void theDetailNamesTheMerchantOfThePayment() throws Exception {
        mvc.perform(get("/api/payments/00000000-0000-0000-0000-000000000014"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.merchantId").value("M2"))
                .andExpect(jsonPath("$.merchantName").value("Cedar & Co"))
                .andExpect(jsonPath("$.amount").value(40.0));
    }

    @Test void theListNamesTheMerchantOnEveryRow() throws Exception {
        mvc.perform(get("/api/merchants/M1/payments?size=20"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].merchantId").value("M1"))
                .andExpect(jsonPath("$.content[0].merchantName").value("Northstar Market"))
                .andExpect(jsonPath("$.content[11].merchantName").value("Northstar Market"));
    }

    @Test void theFilteredListNamesItToo() throws Exception {
        mvc.perform(get("/api/merchants/M3/payments?status=REFUNDED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].merchantName").value("Atlas Goods"));
    }
}
