-- Group orders can offer several menus (options) with their own prices. Each participant picks a quantity per
-- menu; the reservation keeps the per-menu counts and their total in quantity, so capacity rules stay the same.
ALTER TABLE eoulleong.shared_orders ADD COLUMN options jsonb NOT NULL DEFAULT '[]'::jsonb CHECK(jsonb_typeof(options)='array' AND jsonb_array_length(options)<=8);
-- migrate-breakpoint
ALTER TABLE eoulleong.shared_order_reservations ADD COLUMN items jsonb NOT NULL DEFAULT '[]'::jsonb CHECK(jsonb_typeof(items)='array' AND jsonb_array_length(items)<=8);
-- migrate-breakpoint
CREATE OR REPLACE FUNCTION eoulleong.shared_order_json(gid uuid,uid uuid) RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,eoulleong AS $fn$
 SELECT jsonb_build_object('kind',o.kind,'item',o.item,'unit',o.unit,'unitPrice',o.unit_price,'options',o.options,
 'minimum',o.minimum,'maximum',o.maximum,'deadline',o.deadline,'supplier',o.supplier,'scheduleTbd',o.schedule_tbd,
 'isHost',EXISTS(SELECT 1 FROM eoulleong.gatherings g WHERE g.id=gid AND g.host_id=uid),'confirmedAt',o.confirmed_at,'quantity',COALESCE((SELECT sum(r.quantity) FROM eoulleong.shared_order_reservations r WHERE r.gathering_id=gid),0),
 'persona',(SELECT jsonb_build_object('name',p.alias,'avatar',p.avatar,'accessory',p.accessory,'nameMode',p.name_mode,'mood',p.mood) FROM eoulleong.participations p WHERE p.gathering_id=gid AND p.user_id=uid AND p.status='active'),
 'mine',COALESCE((SELECT r.quantity FROM eoulleong.shared_order_reservations r WHERE r.gathering_id=gid AND r.user_id=uid),0),
 'myNote',COALESCE((SELECT r.note FROM eoulleong.shared_order_reservations r WHERE r.gathering_id=gid AND r.user_id=uid),''),
 'myItems',COALESCE((SELECT r.items FROM eoulleong.shared_order_reservations r WHERE r.gathering_id=gid AND r.user_id=uid),'[]'::jsonb),
 -- Options are only listed for people inside the order (participants and the proposer).
 'notes',CASE WHEN EXISTS(SELECT 1 FROM eoulleong.shared_order_reservations r WHERE r.gathering_id=gid AND r.user_id=uid) OR EXISTS(SELECT 1 FROM eoulleong.gatherings g WHERE g.id=gid AND g.host_id=uid)
  THEN COALESCE((SELECT jsonb_agg(jsonb_build_object('name',COALESCE(p.alias,'참여자'),'quantity',r.quantity,'note',r.note,'items',r.items) ORDER BY p.created_at)
   FROM eoulleong.shared_order_reservations r LEFT JOIN eoulleong.participations p ON p.gathering_id=r.gathering_id AND p.user_id=r.user_id AND p.status='active' WHERE r.gathering_id=gid),'[]'::jsonb) END)
 FROM eoulleong.shared_orders o WHERE o.gathering_id=gid;
$fn$;
-- migrate-breakpoint
ALTER FUNCTION eoulleong.request(text,boolean,boolean,text,jsonb) RENAME TO request_before_order_options;
-- migrate-breakpoint
CREATE FUNCTION eoulleong.request(p_subject text,p_admin boolean,p_test boolean,p_op text,p_data jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql SET search_path=pg_catalog,eoulleong AS $fn$
DECLARE response jsonb; gid uuid; opts jsonb; picked jsonb:=COALESCE(p_data->'items','[]'::jsonb); total integer;
BEGIN
 IF p_op='order.reserve' AND jsonb_array_length(picked)>0 THEN
  SELECT o.options INTO opts FROM eoulleong.shared_orders o WHERE o.gathering_id=(p_data->>'gatheringId')::uuid;
  SELECT COALESCE(sum(value::int),0) INTO total FROM jsonb_array_elements_text(picked);
  IF opts IS NULL OR jsonb_array_length(opts)<2 OR jsonb_array_length(picked)<>jsonb_array_length(opts) OR total<>(p_data->>'quantity')::int THEN
   RAISE EXCEPTION '메뉴별 수량을 다시 골라 주세요.';
  END IF;
 END IF;
 response:=eoulleong.request_before_order_options(p_subject,p_admin,p_test,p_op,p_data);
 IF p_op='order.create' AND jsonb_array_length(COALESCE(p_data->'order'->'options','[]'::jsonb))>=2 THEN
  UPDATE eoulleong.shared_orders SET options=p_data->'order'->'options' WHERE gathering_id=(response->>'id')::uuid AND options='[]'::jsonb;
 ELSIF p_op='order.reserve' THEN
  gid:=(p_data->>'gatheringId')::uuid;
  UPDATE eoulleong.shared_order_reservations SET items=picked
   WHERE gathering_id=gid AND user_id=(SELECT id FROM eoulleong.users WHERE subject=p_subject AND is_test=p_test);
 END IF;
 RETURN response;
END;
$fn$;
-- migrate-breakpoint
REVOKE ALL ON FUNCTION eoulleong.request_before_order_options(text,boolean,boolean,text,jsonb),eoulleong.request(text,boolean,boolean,text,jsonb) FROM PUBLIC,anon,authenticated;
