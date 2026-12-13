CREATE OR REPLACE FUNCTION mylist_private.push_event()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare sub record; started timestamptz; lid uuid; v_kind text; item_name text:=''; recipient uuid; win bigint:=nextval('public.mylist_push_event_seq'); actor uuid:=auth.uid();
begin
 -- A dormant migration never enqueues or calls an external service.
 if not coalesce((select enabled from public.mylist_push_config where id),false) then return new;end if;
 if actor is null then return new;end if;
 if tg_table_name='mylist_items' then
  lid:=new.list_id; item_name:=new.name;
  if tg_op='INSERT' then v_kind:='item_added';elsif new.done is distinct from old.done then v_kind:='item_toggled';else return new;end if;
 elsif tg_table_name='mylist_lists' then
  lid:=new.id;if old.completed_at is null and new.completed_at is not null then v_kind:='list_completed';else return new;end if;
 else lid:=new.list_id;v_kind:='list_shared';recipient:=new.user_id;
 end if;
 if v_kind='item_added' then
  -- Serialize writers per device, locking subscriptions in a consistent order.
  for sub in
   select s.id from public.mylist_push_subscriptions s
   where s.user_id<>actor
    and mylist_private.push_allowed(s.user_id,lid,v_kind,s.session_id)
   order by s.id for no key update
  loop
   started:=clock_timestamp();
   -- Never extend the initial deadline or change a claimed/retrying job.
   update public.mylist_push_queue q
    set event_count=q.event_count+1,last_name=left(item_name,160)
    where q.subscription_id=sub.id and q.list_id=lid and q.kind=v_kind
     and q.finished_at is null and q.attempts=0 and q.claim_token is null
     and q.due_at>started;
   if not found then
    insert into public.mylist_push_queue(subscription_id,list_id,kind,bucket,last_name,due_at)
    values(sub.id,lid,v_kind,win,left(item_name,160),started+interval '5 minutes');
   end if;
  end loop;
  return new;
 end if;
 insert into public.mylist_push_queue(subscription_id,list_id,kind,bucket,last_name,due_at)
 select s.id,lid,v_kind,win,left(item_name,160),clock_timestamp()
 from public.mylist_push_subscriptions s
 where s.user_id<>actor and (recipient is null or s.user_id=recipient)
 and mylist_private.push_allowed(s.user_id,lid,v_kind,s.session_id)
;
 return new;
end$function$;
