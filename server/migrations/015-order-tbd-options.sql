-- Group orders can leave the date for later (schedule_tbd): they close when the maximum fills, and the date is
-- agreed in the order room. Each participant can add a short personal option (e.g. 양념 반) seen only inside the order.
ALTER TABLE eoulleong.shared_orders ADD COLUMN schedule_tbd boolean NOT NULL DEFAULT false;
-- migrate-breakpoint
ALTER TABLE eoulleong.shared_order_reservations ADD COLUMN note text NOT NULL DEFAULT '' CHECK(length(note)<=60);
-- migrate-breakpoint
CREATE OR REPLACE FUNCTION eoulleong.shared_order_json(gid uuid,uid uuid) RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,eoulleong AS $fn$
 SELECT jsonb_build_object('kind',o.kind,'item',o.item,'unit',o.unit,'unitPrice',o.unit_price,
 'minimum',o.minimum,'maximum',o.maximum,'deadline',o.deadline,'supplier',o.supplier,'scheduleTbd',o.schedule_tbd,
 'isHost',EXISTS(SELECT 1 FROM eoulleong.gatherings g WHERE g.id=gid AND g.host_id=uid),'confirmedAt',o.confirmed_at,'quantity',COALESCE((SELECT sum(r.quantity) FROM eoulleong.shared_order_reservations r WHERE r.gathering_id=gid),0),
 'persona',(SELECT jsonb_build_object('name',p.alias,'avatar',p.avatar,'accessory',p.accessory,'nameMode',p.name_mode,'mood',p.mood) FROM eoulleong.participations p WHERE p.gathering_id=gid AND p.user_id=uid AND p.status='active'),
 'mine',COALESCE((SELECT r.quantity FROM eoulleong.shared_order_reservations r WHERE r.gathering_id=gid AND r.user_id=uid),0),
 'myNote',COALESCE((SELECT r.note FROM eoulleong.shared_order_reservations r WHERE r.gathering_id=gid AND r.user_id=uid),''),
 -- Options are only listed for people inside the order (participants and the proposer).
 'notes',CASE WHEN EXISTS(SELECT 1 FROM eoulleong.shared_order_reservations r WHERE r.gathering_id=gid AND r.user_id=uid) OR EXISTS(SELECT 1 FROM eoulleong.gatherings g WHERE g.id=gid AND g.host_id=uid)
  THEN COALESCE((SELECT jsonb_agg(jsonb_build_object('name',COALESCE(p.alias,'참여자'),'quantity',r.quantity,'note',r.note) ORDER BY p.created_at)
   FROM eoulleong.shared_order_reservations r LEFT JOIN eoulleong.participations p ON p.gathering_id=r.gathering_id AND p.user_id=r.user_id AND p.status='active' WHERE r.gathering_id=gid),'[]'::jsonb) END)
 FROM eoulleong.shared_orders o WHERE o.gathering_id=gid;
$fn$;
-- migrate-breakpoint
ALTER FUNCTION eoulleong.request(text,boolean,boolean,text,jsonb) RENAME TO request_before_order_tbd;
-- migrate-breakpoint
CREATE FUNCTION eoulleong.request(p_subject text,p_admin boolean,p_test boolean,p_op text,p_data jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql SET search_path=pg_catalog,eoulleong AS $fn$
DECLARE response jsonb; gid uuid;
BEGIN
 response:=eoulleong.request_before_order_tbd(p_subject,p_admin,p_test,p_op,p_data);
 IF p_op='order.create' AND COALESCE((p_data->'order'->>'scheduleTbd')::boolean,false) THEN
  gid:=(response->>'id')::uuid;
  UPDATE eoulleong.shared_orders SET schedule_tbd=true WHERE gathering_id=gid;
 ELSIF p_op='order.reserve' THEN
  gid:=(p_data->>'gatheringId')::uuid;
  UPDATE eoulleong.shared_order_reservations SET note=left(btrim(COALESCE(p_data->>'note','')),60)
   WHERE gathering_id=gid AND user_id=(SELECT id FROM eoulleong.users WHERE subject=p_subject AND is_test=p_test);
 END IF;
 RETURN response;
END;
$fn$;
-- migrate-breakpoint
REVOKE ALL ON FUNCTION eoulleong.request_before_order_tbd(text,boolean,boolean,text,jsonb),eoulleong.request(text,boolean,boolean,text,jsonb) FROM PUBLIC,anon,authenticated;
