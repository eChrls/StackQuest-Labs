package com.example.lockers;

import java.time.Instant;

import jakarta.persistence.*;

@Entity
@Table(name = "parcels")
public class Parcel {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String tracking;
    private String phone;
    @ManyToOne(fetch = FetchType.LAZY)
    private Locker locker;
    private String pickupCode;
    private Instant deliveredAt;
    private Instant returnedAt;

    protected Parcel() {
    }

    public Parcel(String tracking, String phone, Locker locker, String pickupCode, Instant deliveredAt) {
        this.tracking = tracking;
        this.phone = phone;
        this.locker = locker;
        this.pickupCode = pickupCode;
        this.deliveredAt = deliveredAt;
    }

    /** The parcel goes back to the depot and its locker is free again. */
    public void giveBack(Instant when) {
        returnedAt = when;
        locker.release();
    }

    public Long getId() { return id; }
    public String getTracking() { return tracking; }
    public Locker getLocker() { return locker; }
    public String getPickupCode() { return pickupCode; }
    public Instant getDeliveredAt() { return deliveredAt; }
}
