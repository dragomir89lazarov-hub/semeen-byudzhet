-- One-off, asked by the user on 30 Dec 2026: the new period starts on payday, 30 Dec 2026, and ends 28 Jan 2027.
-- Before: 28.11.2026–30.12.2026 and 31.12.2026–28.01.2027. After: 28.11–29.12 and 30.12–28.01.
-- Only the two dates change (order matters: periods may not overlap). Entries belong to periods by date.
update public.pay_cycles set end_date = '2026-12-29'
  where id = '8ec3f3d1-6437-4f47-891f-a3baa6014934' and start_date = '2026-11-28' and end_date = '2026-12-30';
update public.pay_cycles set start_date = '2026-12-30'
  where id = 'e133075f-6ed9-43ea-9eff-2defb6e50d17' and start_date = '2026-12-31' and end_date = '2027-01-28';
select 'CYCLE', start_date::text, end_date::text from public.pay_cycles order by start_date;
