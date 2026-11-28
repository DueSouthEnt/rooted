-- Rotation families for the catalogue, plus a small companion table.
-- Soft warnings only. Nothing here blocks a planting.

update public.veg_crops
set rotation_family = case
  when category = 'Perennials' then 'Other or perennial'
  when family = 'Brassicaceae' or category = 'Brassicas' then 'Brassicas'
  when family = 'Amaryllidaceae' or category = 'Alliums' then 'Alliums'
  when family = 'Apiaceae' then 'Umbellifers'
  when family = 'Fabaceae' or category = 'Legumes' then 'Legumes'
  when family = 'Solanaceae' then 'Solanaceae'
  when family = 'Cucurbitaceae' then 'Cucurbits'
  when family = 'Amaranthaceae' then 'Beet and chard'
  when family = 'Asteraceae' then 'Lettuce and salad'
  else 'Other or perennial'
end
where farm_id is null;

insert into public.veg_companions (id, farm_id, crop_name, other_name, kind, reason, user_created)
values
  ('companion-spring-onion-carrot', null, 'Spring onion', 'Carrot', 'good', 'Spring onions confuse carrot fly.', false),
  ('companion-spring-onion-kale', null, 'Spring onion', 'Kale', 'good', 'Spring onions grow well beside brassicas.', false),
  ('companion-spring-onion-cabbage', null, 'Spring onion', 'Cabbage', 'good', 'Spring onions grow well beside brassicas.', false),
  ('companion-spring-onion-cauliflower', null, 'Spring onion', 'Cauliflower', 'good', 'Spring onions grow well beside brassicas.', false),
  ('companion-spring-onion-calabrese', null, 'Spring onion', 'Calabrese', 'good', 'Spring onions grow well beside brassicas.', false),
  ('companion-spring-onion-sprouts', null, 'Spring onion', 'Brussels sprouts', 'good', 'Spring onions grow well beside brassicas.', false),
  ('companion-spring-onion-pak-choi', null, 'Spring onion', 'Pak choi', 'good', 'Spring onions grow well beside brassicas.', false),
  ('companion-basil-tomato', null, 'Basil', 'Tomato', 'good', 'Basil grows well beside tomatoes.', false),
  ('companion-fennel-all', null, 'Fennel', '*', 'bad', 'Fennel hinders most neighbours.', false),
  ('companion-onion-french-bean', null, 'Onion', 'French bean', 'bad', 'Alliums check the growth of beans and peas.', false),
  ('companion-onion-runner-bean', null, 'Onion', 'Runner bean', 'bad', 'Alliums check the growth of beans and peas.', false),
  ('companion-onion-broad-bean', null, 'Onion', 'Broad bean', 'bad', 'Alliums check the growth of beans and peas.', false),
  ('companion-onion-pea', null, 'Onion', 'Pea', 'bad', 'Alliums check the growth of beans and peas.', false),
  ('companion-garlic-french-bean', null, 'Garlic', 'French bean', 'bad', 'Alliums check the growth of beans and peas.', false),
  ('companion-garlic-pea', null, 'Garlic', 'Pea', 'bad', 'Alliums check the growth of beans and peas.', false),
  ('companion-leek-french-bean', null, 'Leek', 'French bean', 'bad', 'Alliums check the growth of beans and peas.', false),
  ('companion-leek-pea', null, 'Leek', 'Pea', 'bad', 'Alliums check the growth of beans and peas.', false),
  ('companion-spring-onion-french-bean', null, 'Spring onion', 'French bean', 'bad', 'Alliums check the growth of beans and peas.', false),
  ('companion-spring-onion-pea', null, 'Spring onion', 'Pea', 'bad', 'Alliums check the growth of beans and peas.', false),
  ('companion-shallot-french-bean', null, 'Shallot', 'French bean', 'bad', 'Alliums check the growth of beans and peas.', false),
  ('companion-shallot-pea', null, 'Shallot', 'Pea', 'bad', 'Alliums check the growth of beans and peas.', false)
on conflict (id) do nothing;
