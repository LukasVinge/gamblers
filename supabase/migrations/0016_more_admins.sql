-- More than one admin.
-- Run after 0001–0015. Safe to run more than once.
--
-- * An admin can make any member of the group admin.
-- * Nobody can take admin rights away from someone else.
-- * An admin can step down themselves, but only while another admin remains (the group is never left without one).

create or replace function public.set_member_role(p_group uuid, p_user uuid, p_role text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_current text;
begin
  if p_role not in ('admin', 'member') then raise exception 'Unknown role'; end if;
  if not public.is_admin(p_group) then raise exception 'Only group admins can change roles'; end if;

  select role into v_current from public.group_members where group_id = p_group and user_id = p_user;
  if v_current is null then raise exception 'Not a member of this group'; end if;
  if v_current = p_role then return; end if;

  if p_role = 'member' then
    if p_user is distinct from auth.uid() then
      raise exception 'You can only step down yourself – admin rights can''t be taken from someone else';
    end if;
    if (select count(*) from public.group_members where group_id = p_group and role = 'admin') < 2 then
      raise exception 'The group needs at least one admin – make someone else admin first';
    end if;
  end if;

  update public.group_members set role = p_role where group_id = p_group and user_id = p_user;
end;
$$;

revoke execute on function public.set_member_role(uuid, uuid, text) from public, anon;
grant execute on function public.set_member_role(uuid, uuid, text) to authenticated;

notify pgrst, 'reload schema';
