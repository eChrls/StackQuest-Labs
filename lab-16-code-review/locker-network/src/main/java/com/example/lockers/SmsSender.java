package com.example.lockers;

/** Sends a text message through the provider, which takes up to a few seconds to answer. */
public interface SmsSender {

    void send(String phone, String text);
}
