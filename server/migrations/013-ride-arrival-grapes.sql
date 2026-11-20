-- Rides record departure and arrival. When the passenger confirms arrival, Eoulleong (not the passenger)
-- gives the driver grape points. Passengers never pay and points never turn into cash, so no fare changes hands.
ALTER TABLE eoulleong.return_proposals ADD COLUMN departed_at timestamptz, ADD COLUMN arrived_at timestamptz;
-- migrate-breakpoint
CREATE TABLE eoulleong.grape_points (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES eoulleong.users,
 amount integer NOT NULL CHECK(amount BETWEEN 1 AND 10),
 reason text NOT NULL CHECK(reason IN ('ride.driver')),
 proposal_id uuid UNIQUE REFERENCES eoulleong.return_proposals,
 created_at timestamptz NOT NULL DEFAULT now()
);
-- migrate-breakpoint
CREATE INDEX grape_points_user ON eoulleong.grape_points(user_id,created_at DESC);
-- migrate-breakpoint
ALTER TABLE eoulleong.grape_points ENABLE ROW LEVEL SECURITY;
-- migrate-breakpoint
REVOKE ALL ON eoulleong.grape_points FROM PUBLIC,anon,authenticated;
-- migrate-breakpoint
ALTER FUNCTION eoulleong.request(text,boolean,boolean,text,jsonb) RENAME TO request_before_ride_arrival;
-- migrate-breakpoint
CREATE FUNCTION eoulleong.request(p_subject text,p_admin boolean,p_test boolean,p_op text,p_data jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql SET search_path=pg_catalog,eoulleong AS $fn$
DECLARE response jsonb; actor eoulleong.users; me eoulleong.participations; q eoulleong.return_proposals; g eoulleong.gatherings; driver_user uuid; today_awards integer; awarded integer:=0;
BEGIN
 IF p_op='bootstrap' THEN
  response:=eoulleong.request_before_ride_arrival(p_subject,p_admin,p_test,p_op,p_data);
  IF jsonb_typeof(response->'me')='object' THEN
   response:=jsonb_set(response,'{me,grapes}',to_jsonb((SELECT COALESCE(sum(amount),0)::integer FROM eoulleong.grape_points WHERE user_id=(response->'me'->>'id')::uuid)));
  END IF;
  RETURN response;
 END IF;
 IF p_op='snapshot' THEN
  response:=eoulleong.request_before_ride_arrival(p_subject,p_admin,p_test,p_op,p_data);
  IF jsonb_typeof(response->'proposals')='array' THEN
   response:=jsonb_set(response,'{proposals}',COALESCE((
    SELECT jsonb_agg(item||jsonb_build_object('departedAt',r.departed_at,'arrivedAt',r.arrived_at,
     'grapes',(SELECT amount FROM eoulleong.grape_points WHERE proposal_id=r.id)) ORDER BY position)
    FROM jsonb_array_elements(response->'proposals') WITH ORDINALITY AS rows(item,position)
    JOIN eoulleong.return_proposals r ON r.id=(item->>'id')::uuid),'[]'::jsonb));
  END IF;
  RETURN response;
 END IF;
 IF p_op NOT IN ('ride.depart','ride.arrive') THEN
  RETURN eoulleong.request_before_ride_arrival(p_subject,p_admin,p_test,p_op,p_data);
 END IF;
 IF p_subject IS NULL THEN RAISE EXCEPTION 'AUTH:카카오 로그인 후 이용해 주세요.'; END IF;
 SELECT * INTO actor FROM eoulleong.users WHERE subject=p_subject AND is_test=p_test;
 SELECT * INTO q FROM eoulleong.return_proposals WHERE id=(p_data->>'proposalId')::uuid AND gathering_id=(p_data->>'gatheringId')::uuid FOR UPDATE;
 SELECT * INTO me FROM eoulleong.participations WHERE gathering_id=q.gathering_id AND user_id=actor.id AND status='active';
 IF actor.id IS NULL OR q.id IS NULL OR me.id IS NULL OR me.id NOT IN (q.driver_id,q.passenger_id) THEN RAISE EXCEPTION 'FORBIDDEN:이 귀가의 당사자만 할 수 있어요.'; END IF;
 IF q.status<>'accepted' THEN RAISE EXCEPTION '양쪽이 확인한 귀가에서만 할 수 있어요.'; END IF;
 SELECT * INTO g FROM eoulleong.gatherings WHERE id=q.gathering_id;
 IF now()<g.starts_at OR now()>g.ends_at+interval '8 hours' THEN RAISE EXCEPTION '모임 당일 귀가 시간에만 출발과 도착을 기록할 수 있어요.'; END IF;
 IF p_op='ride.depart' THEN
  UPDATE eoulleong.return_proposals SET departed_at=COALESCE(departed_at,now()),updated_at=now() WHERE id=q.id RETURNING * INTO q;
  RETURN jsonb_build_object('departedAt',q.departed_at);
 END IF;
 IF me.id<>q.passenger_id THEN RAISE EXCEPTION 'FORBIDDEN:도착은 함께 탄 사람이 확인해요.'; END IF;
 IF q.departed_at IS NULL THEN RAISE EXCEPTION '출발을 먼저 기록해 주세요.'; END IF;
 IF q.arrived_at IS NOT NULL THEN
  RETURN jsonb_build_object('arrivedAt',q.arrived_at,'awarded',COALESCE((SELECT amount FROM eoulleong.grape_points WHERE proposal_id=q.id),0));
 END IF;
 IF now()<q.departed_at+interval '3 minutes' THEN RAISE EXCEPTION '출발하고 조금 뒤에 도착을 확인할 수 있어요.'; END IF;
 UPDATE eoulleong.return_proposals SET arrived_at=now(),updated_at=now() WHERE id=q.id RETURNING * INTO q;
 SELECT user_id INTO driver_user FROM eoulleong.participations WHERE id=q.driver_id;
 PERFORM 1 FROM eoulleong.users WHERE id=driver_user FOR UPDATE;
 SELECT count(*) INTO today_awards FROM eoulleong.grape_points WHERE user_id=driver_user AND reason='ride.driver'
  AND (created_at AT TIME ZONE 'Asia/Seoul')::date=(now() AT TIME ZONE 'Asia/Seoul')::date;
 -- At most three rewarded rides per driver per day keeps the reward from being farmed.
 IF today_awards<3 THEN
  INSERT INTO eoulleong.grape_points(user_id,amount,reason,proposal_id) VALUES(driver_user,3,'ride.driver',q.id) ON CONFLICT(proposal_id) DO NOTHING;
  awarded:=3;
 END IF;
 RETURN jsonb_build_object('arrivedAt',q.arrived_at,'awarded',awarded);
END;
$fn$;
-- migrate-breakpoint
REVOKE ALL ON FUNCTION eoulleong.request_before_ride_arrival(text,boolean,boolean,text,jsonb),eoulleong.request(text,boolean,boolean,text,jsonb) FROM PUBLIC,anon,authenticated;
