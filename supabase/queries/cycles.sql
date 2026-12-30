-- Read-only: all pay cycles and the number of entries in each.
select 'CYCLE', c.start_date::text, c.end_date::text, (c.end_date - c.start_date + 1)::text as days,
  (select count(*) from transactions t where t.household_id = c.household_id and t.deleted_at is null and t.occurred_on between c.start_date and c.end_date)::text as txs,
  c.id::text
from pay_cycles c order by c.start_date;
select 'PAYDAY', h.payday_rule::text, '', '', '', h.id::text from households h;
