// node dev/test-ics.cjs
const assert = require('assert');
const { eventsBetween } = require('../api/_lib/ics');
const cal = (...e) => ['BEGIN:VCALENDAR', ...e, 'END:VCALENDAR'].join('\r\n');
const ev = (...l) => ['BEGIN:VEVENT', ...l, 'END:VEVENT'].join('\r\n');
const win = (a, b) => [Date.parse(a), Date.parse(b)];
const run = (text, a, b) => eventsBetween(text, ...win(a, b)).map(e => e.start);

// UTC und Zeitzone ergeben denselben Zeitpunkt, Sommer wie Winter
assert.deepStrictEqual(run(cal(ev('UID:a', 'DTSTART:20270112T090000Z', 'DTEND:20270112T100000Z')), '2027-01-01', '2027-02-01'), ['2027-01-12T09:00:00.000Z']);
assert.deepStrictEqual(run(cal(ev('UID:a', 'DTSTART;TZID=Europe/Berlin:20270712T100000', 'DTEND;TZID=Europe/Berlin:20270712T110000')), '2027-07-01', '2027-08-01'), ['2027-07-12T08:00:00.000Z']);
// Wochenserie behält 10 Uhr Ortszeit über die Umstellung am 28.03.2027
assert.deepStrictEqual(run(cal(ev('UID:w', 'DTSTART;TZID=Europe/Berlin:20270322T100000', 'DTEND;TZID=Europe/Berlin:20270322T110000', 'RRULE:FREQ=WEEKLY;COUNT=3')), '2027-03-01', '2027-05-01'),
  ['2027-03-22T09:00:00.000Z', '2027-03-29T08:00:00.000Z', '2027-04-05T08:00:00.000Z']);
// Ausnahme, verschobener Einzeltermin, UNTIL
const series = cal(
  ev('UID:s', 'DTSTART;TZID=Europe/Berlin:20270104T090000', 'DTEND;TZID=Europe/Berlin:20270104T093000', 'RRULE:FREQ=WEEKLY;BYDAY=MO,WE;UNTIL=20270113T225959Z', 'EXDATE;TZID=Europe/Berlin:20270106T090000', 'SUMMARY:Serie'),
  ev('UID:s', 'RECURRENCE-ID;TZID=Europe/Berlin:20270111T090000', 'DTSTART;TZID=Europe/Berlin:20270111T140000', 'DTEND;TZID=Europe/Berlin:20270111T143000', 'SUMMARY:Verschoben'));
assert.deepStrictEqual(run(series, '2027-01-01', '2027-02-01'), ['2027-01-04T08:00:00.000Z', '2027-01-11T13:00:00.000Z', '2027-01-13T08:00:00.000Z']);
// Letzter Freitag im Monat, 31. überspringt kurze Monate, Geburtstag jährlich
assert.deepStrictEqual(run(cal(ev('UID:m', 'DTSTART;VALUE=DATE:20270129', 'DTEND;VALUE=DATE:20270130', 'RRULE:FREQ=MONTHLY;BYDAY=-1FR')), '2027-02-01', '2027-04-01'), ['2027-02-26', '2027-03-26']);
assert.deepStrictEqual(run(cal(ev('UID:m', 'DTSTART;VALUE=DATE:20270131', 'RRULE:FREQ=MONTHLY')), '2027-01-01', '2027-06-01'), ['2027-01-31', '2027-03-31', '2027-05-31']);
assert.deepStrictEqual(run(cal(ev('UID:y', 'DTSTART;VALUE=DATE:20101224', 'RRULE:FREQ=YEARLY')), '2026-12-01', '2027-01-15'), ['2026-12-24']);
// Mehrtägig und laufend, abgesagt, Zeilenumbruch, Erinnerung im Termin
assert.deepStrictEqual(run(cal(ev('UID:l', 'DTSTART;VALUE=DATE:20270101', 'DTEND;VALUE=DATE:20270110')), '2027-01-05', '2027-01-06'), ['2027-01-01']);
assert.deepStrictEqual(run(cal(ev('UID:c', 'DTSTART:20270112T090000Z', 'STATUS:CANCELLED')), '2027-01-01', '2027-02-01'), []);
const folded = eventsBetween(cal(ev('UID:f', 'DTSTART:20270112T090000Z', 'SUMMARY:Lang\\, mit', '  Umbruch', 'BEGIN:VALARM', 'SUMMARY:falsch', 'END:VALARM')), ...win('2027-01-01', '2027-02-01'));
assert.strictEqual(folded[0].title, 'Lang, mit Umbruch');
console.log('Kalender: alle Prüfungen bestanden');
