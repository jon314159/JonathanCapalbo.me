-- Read-only portfolio follow-up. Run after Movie_Rental_Database.sql.
-- A return ends the rental immediately. A NULL return leaves it open.
-- The (media_id, rental_date) key makes the earlier checkout unambiguous.
SELECT a.media_id,
       a.rental_date AS earlier_checkout,
       a.return_date AS earlier_return,
       b.rental_date AS later_checkout,
       b.return_date AS later_return
FROM rental_history a
JOIN rental_history b
  ON b.media_id = a.media_id
 AND a.rental_date < b.rental_date
WHERE (a.return_date IS NULL OR b.rental_date < a.return_date)
  AND (b.return_date IS NULL OR b.rental_date < b.return_date)
ORDER BY a.media_id, a.rental_date, b.rental_date;
