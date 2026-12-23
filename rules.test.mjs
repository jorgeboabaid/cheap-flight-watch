import test from "node:test";
import assert from "node:assert/strict";
import { entryStop, isTooShort, shouldShow, windows } from "./rules.mjs";

const flight = (toCountry, toCity, departureTime, arrivalTime) => ({ toCountry, toCity, departureTime, arrivalTime });
const viaBrazil = (nextDeparture) => ({
  segments: [
    flight("Spain", "Madrid", "2027-03-01T08:00:00", "2027-03-01T10:00:00"),
    flight("Brazil", "Sao Paulo", "2027-03-01T12:00:00", "2027-03-01T20:00:00"),
    flight("Brazil", "Porto Alegre", nextDeparture, "2027-03-02T01:00:00"),
  ],
});

test("the stop that counts is the first one in the destination country", () => {
  assert.deepEqual(entryStop(viaBrazil("2027-03-01T22:30:00"), "Brazil"), { minutes: 150, city: "Sao Paulo" });
});

test("a flight straight to the destination has no entry stop and is kept", () => {
  const direct = { segments: [flight("Brazil", "Sao Paulo", "2027-03-01T12:00:00", "2027-03-01T20:00:00")] };
  assert.equal(entryStop(direct, "Brazil"), null);
  assert.equal(isTooShort(null, 120), false);
});

test("50 minutes to clear immigration is dropped, exactly the minimum is kept", () => {
  assert.equal(isTooShort(entryStop(viaBrazil("2027-03-01T20:50:00"), "Brazil"), 120), true);
  assert.equal(isTooShort(entryStop(viaBrazil("2027-03-01T22:00:00"), "Brazil"), 120), false);
});

test("search windows start tomorrow, leave no day out and stop at the end date", () => {
  assert.deepEqual(windows(new Date(2026, 11, 23), 2), [
    ["24/12/2026", "07/01/2027"],
    ["08/01/2027", "22/01/2027"],
    ["23/01/2027", "06/02/2027"],
    ["07/02/2027", "21/02/2027"],
    ["22/02/2027", "23/02/2027"],
  ]);
});

test("a match comes back only when it is cheaper or old enough", () => {
  const day = 86400000;
  const before = { price: 500, at: 0 };
  assert.equal(shouldShow({ price: 500 }, undefined, day, 7), true);
  assert.equal(shouldShow({ price: 500 }, before, day, 7), false);
  assert.equal(shouldShow({ price: 499 }, before, day, 7), true);
  assert.equal(shouldShow({ price: 500 }, before, 7 * day, 7), true);
});
