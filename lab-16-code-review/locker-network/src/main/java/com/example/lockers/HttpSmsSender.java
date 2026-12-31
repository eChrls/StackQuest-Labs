package com.example.lockers;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
public class HttpSmsSender implements SmsSender {

    private final RestClient client;

    public HttpSmsSender(@Value("${sms.url:http://localhost:9099/messages}") String url) {
        var requests = new JdkClientHttpRequestFactory(HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(2)).build());
        requests.setReadTimeout(Duration.ofSeconds(10));
        client = RestClient.builder().baseUrl(url).requestFactory(requests).build();
    }

    @Override
    public void send(String phone, String text) {
        client.post().body(Map.of("to", phone, "text", text)).retrieve().toBodilessEntity();
    }
}
