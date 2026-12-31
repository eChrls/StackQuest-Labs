# Guide: deliveries in the parcel lockers

## How to read this change

The code is tidy and each method does what its name says. The problems are in **what surrounds each method**: which transaction is open, who else is running the same line, and who reads the answer. With `@Transactional`, draw where it begins and where it ends before reading the lines inside.

Seven problems. The first three block the merge: two parcels in one locker, a job that does nothing, and a code in the wrong hands.

## Step 1: Two parcels get the same locker

The transaction reads the first free locker and then marks it. Two couriers at the same station read before either one saves, and both see locker 1 as free. `@Transactional` does not prevent it: with `READ COMMITTED`, the default level of PostgreSQL, a normal read does not lock anything. The second `UPDATE` waits for the first and then writes `occupied = true` again, without complaining.

**Impact.** The second courier opens a locker that is already full, or two recipients have a code for the same one. It happens at rush hour, in front of the customer, and leaves no error in the log.

The read has to reserve the row. With `SKIP LOCKED`, the second courier takes the next free locker instead of waiting:

```java
@Query(value = """
        SELECT * FROM lockers WHERE station_id = :stationId AND NOT occupied
        ORDER BY number LIMIT 1 FOR UPDATE SKIP LOCKED""", nativeQuery = true)
Optional<Locker> takeFree(long stationId);
```

`synchronized` would not be enough: there are three instances.

## Step 2: The night job does not free any locker

`giveBackExpired()` calls `giveBack()` on the same object. The transaction of `@Transactional` is opened by a proxy that Spring puts around the bean, and a call to `this` does not go through it. Without a transaction, `findById` returns an entity that nobody is watching any more: `giveBack` changes it in memory and the change is lost. In fact, reaching the locker through its lazy relation fails, and the `catch` turns it into one more line in the log.

**Impact.** Not one parcel goes back. The lockers fill up, and in a few days the stations take no more deliveries.

The transaction is opened by hand, one for each parcel:

```java
transaction.executeWithoutResult(
        tx -> parcels.findById(parcel.getId()).orElseThrow().giveBack(clock.instant()));
```

Moving `giveBack` to another bean works too: then the call does go through the proxy. A `@Transactional` on the whole job would not be the same, because one failure would undo all the parcels.

## Step 3: The courier receives the code of the locker

`ParcelView` is the answer to the courier, and it includes `pickupCode`. The description says that the courier only needs to know which locker to use. The code is what proves that somebody is the recipient.

**Impact.** Any courier, and any log of the courier companies' applications, has the codes to open the lockers with other people's parcels.

```java
/** What the courier sees. The code is only for the recipient. */
public record ParcelView(long id, String tracking, int locker) { }
```

## Step 4: The message goes out before the delivery is saved

`sms.send` runs inside the transaction. That mixes two things that cannot be undone together:

- If the `COMMIT` fails, the recipient already has a code that does not exist.
- If the provider fails, the exception undoes a delivery that was fine.
- While the provider answers, up to several seconds, the transaction stays open and its row stays locked.

**Impact.** A problem at the text message company stops the deliveries at all the stations.

The service publishes an event, and the message goes out after the `COMMIT`:

```java
@TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
public void send(Delivered delivered) {
    sms.send(delivered.phone(), "Your parcel is in locker %d. Your code is %s".formatted(...));
}
```

It is not perfect: if the provider fails now, the delivery is safe but the message is lost, and only the log knows. To retry it, the message has to be saved as well (see the questions at the end).

## Step 5: Three days are almost four

`toDays()` returns whole days and throws away the rest. After three days and twenty hours it returns 3, and `3 > 3` is false. The parcel is only given back once it has completed **four** days.

**Impact.** Each forgotten parcel keeps its locker one more night. In a full station, that is one delivery less every day.

Compare durations, without rounding:

```java
private static final Duration MAX_STAY = Duration.ofDays(3);
...
if (Duration.between(parcel.getDeliveredAt(), clock.instant()).compareTo(MAX_STAY) > 0) {
```

## Step 6: The map makes 801 queries

`stations()` reads the stations and then asks for two counts for each one. With 400 stations, that is 801 queries, and each open map repeats them every ten seconds.

**Impact.** Three people in the control room are about 240 queries per second, day and night, on the same database that the couriers are waiting for.

One query with a `GROUP BY` returns the same:

```java
@Query("""
        SELECT new com.example.lockers.DeliveryService$StationStatus(
            s.id, s.name, count(l), count(CASE WHEN l.occupied = false THEN 1 END))
        FROM Station s LEFT JOIN Locker l ON l.station = s
        GROUP BY s.id, s.name ORDER BY s.name""")
List<DeliveryService.StationStatus> status();
```

The `LEFT JOIN` keeps the stations that have no lockers yet.

## Step 7: The tests have a transaction that production does not have

`@Transactional` on the test class opens a transaction around each test. The job joins it, everything it reads is still being watched, and the locker is freed: `aForgottenParcelLeavesItsLocker` passes with a job that does nothing in production. Besides, the job is created with `new`, five days pass where the limit is three, and nobody checks the message or two couriers at once.

**Impact.** The green build is what hides the worst problem of the change. It would be found out at the stations.

Without the annotation, each test cleans up what it saves:

```java
@SpringBootTest
class DeliveryTest {
    @AfterEach
    void clean() { parcels.deleteAll(); lockers.deleteAll(); stations.deleteAll(); }

    @Test
    void aForgottenParcelLeavesItsLocker() {
        deliveries.deliver(station(1).getId(), "TRACK-1", "600000001");
        after(Duration.ofDays(3).minusMinutes(1)).giveBackExpired();
        assertThat(occupied()).isEqualTo(1);
        after(Duration.ofDays(3).plusMinutes(1)).giveBackExpired();
        assertThat(occupied()).isZero();
    }
}
```

## Other fair comments

They are not on the list, but they are good questions for Marcos:

- The job loads all the parcels that are in a locker and filters them in Java. There are at most as many as lockers, so it works, but the condition belongs in the query.
- A database constraint could forbid two parcels in one locker: a unique index on `locker_id` where `returned_at IS NULL`. It would not replace the lock, but it would turn a silent error into a visible one.

## How to say it

Seven comments on the first big change of a colleague are a lot. Begin with the three that block, and say so. For the job, a test without `@Transactional` that fails is better than an explanation of proxies: Marcos sees it in one run.

## Follow-up questions

- **How would you make sure that no message is lost?** With an *outbox*: the message is saved in a table, in the same transaction as the parcel, and another process sends it and retries. It may be sent twice, so it must do no harm if it is repeated.
- **`FOR UPDATE SKIP LOCKED` or optimistic locking with `@Version`?** With `@Version`, the second courier gets an error and has to try again. With many couriers after the same first locker, almost all of them would collide. `SKIP LOCKED` shares out the rows without collisions.
- **Does the listener after the commit release the database connection?** Not yet: the row is free, but the thread keeps its connection until the listener ends. If the provider is slow, the pool can run out. `@Async` on the listener, or the outbox, avoids it.
- **What would change if the three instances ran the job?** Two of them could give back the same parcel at once. The query would need `FOR UPDATE SKIP LOCKED` too, or a lock for the whole job.
