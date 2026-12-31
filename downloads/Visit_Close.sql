-- Fictional visit V1002. Run this standalone query in SQLite.
-- The intentionally faulty join repeats the fee for every ledger entry.
WITH
  fees(visit_id, fee_cents) AS (VALUES ('V1002', 45000)),
  ledger(visit_id, posted_cents) AS (
    VALUES ('V1002', 15000), ('V1002', 5000)
  ),
  faulty AS (
    SELECT visit_id, SUM(fee_cents - posted_cents) AS balance_cents
    FROM fees JOIN ledger USING (visit_id)
    GROUP BY visit_id
  ),
  prior AS (
    SELECT visit_id, SUM(posted_cents) AS billed_cents
    FROM ledger
    GROUP BY visit_id
  )
SELECT visit_id,
       faulty.balance_cents AS faulty_cents,
       fees.fee_cents - prior.billed_cents AS corrected_cents
FROM fees JOIN prior USING (visit_id) JOIN faulty USING (visit_id);
