# Review: deliveries in the parcel lockers

A company has parcel lockers in stations and petrol stations: 400 sites, with 20 to 60 lockers each. The service is written in Spring Boot, with PostgreSQL, and runs in three instances. Marcos has added the deliveries and asks for your review before the pilot, which starts with two courier companies.

## Deliveries: a locker, a code and a text message

> *Marcos wants to merge 5 files*
>
> - **`POST /stations/{id}/parcels`**: a courier arrives with a parcel, and the service gives it the first free locker. The recipient gets a text message with the code that opens it. The answer tells the courier which locker to use.
> - **`ExpiryJob`**: every night, the parcels that have been in their locker for more than three days go back to the depot and the locker is free again. If one parcel fails, the rest go on.
> - **`GET /stations`**: lockers and free lockers of each station, for the map of the control room. It refreshes every ten seconds.
>
> The table and the entity `Parcel` were already merged last week. The recipient's side, which opens the locker with the code, comes in the next change. The depot never repeats a tracking number. Only one instance runs the scheduled jobs: that is already set in the deployment.
>
> At rush hour, several couriers unload at the same station at once. All tests pass.

## What to do

- Read the change in **Changes**. The rest of the project is in **Project**, with the change applied.
- Comment on each line where you see a problem: what happens, to whom, and how serious it is.
- Something is missing? Comment where it should be.
- Not everything that looks odd is wrong. Comments on code that is right count against you.
- Press **Send review** when you would stand behind it.

To run the tests of the project, open a terminal in **Project**: `stackquest-mvn`.
