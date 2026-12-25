begin;

alter table public.mr_learners
  drop constraint mr_learners_avatar_check,
  add constraint mr_learners_avatar_check check (avatar in (
    'fox','owl','bear','cat','rocket','star','dragon','hedgehog','penguin','panda',
    'robot','astronaut','wizard','unicorn','frog','turtle','octopus','axolotl',
    'dinosaur','bee','bat','yeti','jellyfish','capybara'
  )),
  add column theme text not null default 'sunny' check (theme in (
    'sunny','speed','mushroom','dragon','space','ocean','dino','candy','ninja','forest','arcade'
  ));

create function public.save_child_appearance(p_avatar text, p_theme text, p_child_token text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  learner_id uuid := myrank_private.child_learner(p_child_token);
  saved public.mr_learners;
begin
  perform myrank_private.consume_limit('save_child_appearance',30,60,p_child_token);
  update public.mr_learners
    set avatar = p_avatar, theme = p_theme
    where id = learner_id
    returning * into strict saved;
  return jsonb_build_object('avatar',saved.avatar,'theme',saved.theme);
end;
$$;

revoke all on function public.save_child_appearance(text,text,text) from public,anon,authenticated;
grant execute on function public.save_child_appearance(text,text,text) to anon,authenticated;

commit;
