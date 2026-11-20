-- Read-only: categories and accounts with their colour index, to check for repeated colours.
select 'CAT' as t, c.color::text, c.name, c.is_archived::text, coalesce(c.group_name, ''), c.sort_order::text from categories c
union all
select 'BUCKET', b.color::text, b.name, b.is_archived::text, b.kind, b.sort_order::text from buckets b
order by 1, 5, 2;
