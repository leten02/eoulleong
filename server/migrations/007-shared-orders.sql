-- Shared orders extend gatherings; no existing rows or supplier offers are seeded.
CREATE TABLE eoulleong.shared_orders (
 gathering_id uuid PRIMARY KEY REFERENCES eoulleong.gatherings,
 kind text NOT NULL CHECK(kind IN ('split','visit')),
 item text NOT NULL CHECK(length(item) BETWEEN 2 AND 160),
 unit text NOT NULL CHECK(length(unit) BETWEEN 1 AND 12),
 unit_price integer NOT NULL CHECK(unit_price BETWEEN 0 AND 1000000),
 minimum integer NOT NULL CHECK(minimum BETWEEN 2 AND 29),
 maximum integer NOT NULL CHECK(maximum BETWEEN minimum AND 29),
 deadline timestamptz NOT NULL,
 supplier text NOT NULL CHECK(length(supplier) BETWEEN 2 AND 80),
 confirmed_at timestamptz
);
-- migrate-breakpoint
CREATE TABLE eoulleong.shared_order_reservations (
 gathering_id uuid NOT NULL REFERENCES eoulleong.shared_orders,
 user_id uuid NOT NULL REFERENCES eoulleong.users,
 quantity integer NOT NULL CHECK(quantity BETWEEN 1 AND 5),
 PRIMARY KEY(gathering_id,user_id)
);
-- migrate-breakpoint
ALTER TABLE eoulleong.shared_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE eoulleong.shared_order_reservations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON eoulleong.shared_orders,eoulleong.shared_order_reservations FROM PUBLIC;
-- migrate-breakpoint
CREATE FUNCTION eoulleong.shared_order_json(gid uuid,uid uuid) RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,eoulleong AS $fn$
 SELECT jsonb_build_object('kind',o.kind,'item',o.item,'unit',o.unit,'unitPrice',o.unit_price,
 'minimum',o.minimum,'maximum',o.maximum,'deadline',o.deadline,'supplier',o.supplier,
 'isHost',EXISTS(SELECT 1 FROM eoulleong.gatherings g WHERE g.id=gid AND g.host_id=uid),'confirmedAt',o.confirmed_at,'quantity',COALESCE((SELECT sum(r.quantity) FROM eoulleong.shared_order_reservations r WHERE r.gathering_id=gid),0),
 'persona',(SELECT jsonb_build_object('name',p.alias,'avatar',p.avatar,'accessory',p.accessory,'nameMode',p.name_mode,'mood',p.mood) FROM eoulleong.participations p WHERE p.gathering_id=gid AND p.user_id=uid AND p.status='active'),
 'mine',COALESCE((SELECT r.quantity FROM eoulleong.shared_order_reservations r WHERE r.gathering_id=gid AND r.user_id=uid),0))
 FROM eoulleong.shared_orders o WHERE o.gathering_id=gid;
$fn$;
-- migrate-breakpoint
-- Preserve the existing authenticated chat, persona and ride implementation.
ALTER FUNCTION eoulleong.request(text,boolean,boolean,text,jsonb) RENAME TO request_before_orders;
-- migrate-breakpoint
CREATE FUNCTION eoulleong.request(p_subject text,p_admin boolean,p_test boolean,p_op text,p_data jsonb DEFAULT '{}') RETURNS jsonb LANGUAGE plpgsql SET search_path=pg_catalog,eoulleong AS $fn$
DECLARE result jsonb; uid uuid; gid uuid; g eoulleong.gatherings; o eoulleong.shared_orders; v jsonb; amount integer; total integer; old_amount integer;
BEGIN
 IF p_op='bootstrap' THEN
  result:=eoulleong.request_before_orders(p_subject,p_admin,p_test,p_op,p_data);
  uid:=(result->'me'->>'id')::uuid;
  RETURN result||jsonb_build_object('ordersEnabled',true,
   'events',COALESCE((SELECT jsonb_agg(e||jsonb_build_object('order',eoulleong.shared_order_json((e->>'id')::uuid,uid))) FROM jsonb_array_elements(result->'events') e),'[]'::jsonb),
   'mine',COALESCE((SELECT jsonb_agg(e||jsonb_build_object('order',eoulleong.shared_order_json((e->>'id')::uuid,uid))) FROM jsonb_array_elements(result->'mine') e),'[]'::jsonb));
 END IF;
 IF p_op='order.create' THEN
  v:=p_data->'order';
  IF (v->>'deadline')::timestamptz<=now() OR (v->>'deadline')::timestamptz>=(p_data->'event'->>'startsAt')::timestamptz THEN RAISE EXCEPTION '모집 마감은 지금 이후, 이용 시작 전으로 정해 주세요.'; END IF;
  result:=eoulleong.request_before_orders(p_subject,p_admin,p_test,'event.create',p_data);
  gid:=(result->>'id')::uuid;
  -- Retry an acknowledged creation without resetting terms or reservations.
  IF EXISTS(SELECT 1 FROM eoulleong.shared_orders WHERE gathering_id=gid) THEN RETURN result; END IF;
  INSERT INTO eoulleong.shared_orders(gathering_id,kind,item,unit,unit_price,minimum,maximum,deadline,supplier)
   VALUES(gid,v->>'kind',v->>'item',v->>'unit',(v->>'unitPrice')::int,(v->>'minimum')::int,(v->>'maximum')::int,(v->>'deadline')::timestamptz,v->>'supplier');
  RETURN result;
 END IF;
 gid:=(p_data->>'gatheringId')::uuid;
 -- One gathering lock serializes reservations, cancellation and confirmation.
 IF p_op IN ('order.reserve','order.withdraw','order.confirm','event.join','event.leave','event.cancel') THEN
  SELECT * INTO g FROM eoulleong.gatherings WHERE id=gid AND is_test=p_test FOR UPDATE;
  SELECT * INTO o FROM eoulleong.shared_orders WHERE gathering_id=g.id;
 END IF;
 IF p_op LIKE 'order.%' OR (o.gathering_id IS NOT NULL AND p_op IN ('event.join','event.leave')) THEN
  -- Reuse identity/test-boundary validation, including first login registration.
  PERFORM eoulleong.request_before_orders(p_subject,p_admin,p_test,'bootstrap','{}');
  SELECT id INTO uid FROM eoulleong.users WHERE subject=p_subject AND is_test=p_test;
  IF uid IS NULL THEN RAISE EXCEPTION 'AUTH:카카오 로그인 후 이용해 주세요.'; END IF;
  IF o.gathering_id IS NULL OR g.status<>'open' THEN RAISE EXCEPTION '모집을 찾을 수 없거나 취소됐어요.'; END IF;
  IF p_op='event.join' THEN RAISE EXCEPTION '수량과 조건을 확인한 뒤 주문을 신청해 주세요.'; END IF;
  IF p_op='order.confirm' THEN
   IF g.host_id<>uid THEN RAISE EXCEPTION 'FORBIDDEN:제안한 사람만 진행을 확정할 수 있어요.'; END IF;
   IF o.confirmed_at IS NOT NULL THEN RETURN jsonb_build_object('ok',true); END IF;
   IF o.deadline<=now() THEN RAISE EXCEPTION '모집 기한이 지났어요. 새 조건으로 다시 제안해 주세요.'; END IF;
   SELECT COALESCE(sum(quantity),0) INTO total FROM eoulleong.shared_order_reservations WHERE gathering_id=gid;
   IF total<o.minimum OR COALESCE((p_data->>'supplierAgreed')::boolean,false) IS NOT TRUE THEN RAISE EXCEPTION '최소 수량과 제공자 협의를 확인해 주세요.'; END IF;
   UPDATE eoulleong.shared_orders SET confirmed_at=now() WHERE gathering_id=gid;
   INSERT INTO eoulleong.audit(actor_id,action,subject_id,detail) VALUES(uid,'order.confirm',gid,jsonb_build_object('quantity',total,'supplierAgreed',true));
   RETURN jsonb_build_object('ok',true);
  END IF;
  IF o.confirmed_at IS NOT NULL THEN RAISE EXCEPTION '진행이 확정됐어요. 변경이 필요하면 대화에서 제안자와 확인해 주세요.'; END IF;
  IF p_op='order.reserve' THEN
   IF o.deadline<=now() THEN RAISE EXCEPTION '신청 기한이 지났어요.'; END IF;
   amount:=(p_data->>'quantity')::int;
   IF amount IS NULL OR amount NOT BETWEEN 1 AND 5 THEN RAISE EXCEPTION '수량은 1~5 사이로 골라 주세요.'; END IF;
   SELECT COALESCE(sum(quantity),0) INTO total FROM eoulleong.shared_order_reservations WHERE gathering_id=gid;
   SELECT quantity INTO old_amount FROM eoulleong.shared_order_reservations WHERE gathering_id=gid AND user_id=uid;
   IF total-COALESCE(old_amount,0)+amount>o.maximum THEN RAISE EXCEPTION '남은 수량보다 많아요. 새로 확인해 주세요.'; END IF;
   PERFORM eoulleong.bump_rate(uid,'order.reserve',20);
   PERFORM eoulleong.request_before_orders(p_subject,p_admin,p_test,'event.join',p_data);
   PERFORM eoulleong.save_persona((SELECT id FROM eoulleong.participations WHERE gathering_id=gid AND user_id=uid),p_data->'persona');
   INSERT INTO eoulleong.shared_order_reservations VALUES(gid,uid,amount) ON CONFLICT(gathering_id,user_id) DO UPDATE SET quantity=EXCLUDED.quantity;
   RETURN jsonb_build_object('id',gid);
  END IF;
  IF p_op IN ('order.withdraw','event.leave') THEN
   DELETE FROM eoulleong.shared_order_reservations WHERE gathering_id=gid AND user_id=uid;
   IF g.host_id<>uid THEN PERFORM eoulleong.request_before_orders(p_subject,p_admin,p_test,'event.leave',p_data); END IF;
   RETURN jsonb_build_object('ok',true);
  END IF;
  RAISE EXCEPTION '지원하지 않는 주문 요청이에요.';
 END IF;
 result:=eoulleong.request_before_orders(p_subject,p_admin,p_test,p_op,p_data);
 IF p_op='event.cancel' THEN DELETE FROM eoulleong.shared_order_reservations WHERE gathering_id=gid; END IF;
 IF p_op='snapshot' THEN result:=jsonb_set(result,'{event}',(result->'event')||jsonb_build_object('order',eoulleong.shared_order_json(gid,(SELECT id FROM eoulleong.users WHERE subject=p_subject)))); END IF;
 RETURN result;
END;
$fn$;
-- migrate-breakpoint
REVOKE ALL ON FUNCTION eoulleong.request_before_orders(text,boolean,boolean,text,jsonb),eoulleong.shared_order_json(uuid,uuid),eoulleong.request(text,boolean,boolean,text,jsonb) FROM PUBLIC;
