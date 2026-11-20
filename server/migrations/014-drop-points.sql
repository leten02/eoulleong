-- Where a rider gets off (a public spot near home, or the home address). Only the owner reads the address;
-- a driver sees the passenger's point as a pin from the gathering day until arrival is confirmed.
ALTER TABLE eoulleong.users ADD COLUMN drop_point jsonb, ADD COLUMN drop_point_consent_at timestamptz;
-- migrate-breakpoint
ALTER FUNCTION eoulleong.request(text,boolean,boolean,text,jsonb) RENAME TO request_before_drop_points;
-- migrate-breakpoint
CREATE FUNCTION eoulleong.request(p_subject text,p_admin boolean,p_test boolean,p_op text,p_data jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql SET search_path=pg_catalog,eoulleong AS $fn$
DECLARE response jsonb; actor eoulleong.users; place jsonb; kind text;
BEGIN
 IF p_op IN ('drop.set','drop.clear') THEN
  PERFORM eoulleong.request_before_drop_points(p_subject,p_admin,p_test,'bootstrap','{}');
  SELECT * INTO actor FROM eoulleong.users WHERE subject=p_subject AND is_test=p_test;
  IF p_subject IS NULL OR actor.id IS NULL THEN RAISE EXCEPTION 'AUTH:카카오 로그인 후 이용해 주세요.'; END IF;
  IF p_op='drop.clear' THEN
   UPDATE eoulleong.users SET drop_point=NULL,drop_point_consent_at=NULL WHERE id=actor.id;
   RETURN jsonb_build_object('ok',true);
  END IF;
  place:=p_data->'place';kind:=p_data->>'kind';
  IF kind NOT IN ('public','home') OR COALESCE((p_data->>'consent')::boolean,false) IS NOT TRUE THEN RAISE EXCEPTION '내릴 곳 종류와 동의를 확인해 주세요.'; END IF;
  UPDATE eoulleong.users SET drop_point=jsonb_build_object('kind',kind,'name',place->>'name','address',COALESCE(place->>'address',''),'lat',(place->>'lat')::float8,'lng',(place->>'lng')::float8),drop_point_consent_at=now() WHERE id=actor.id;
  RETURN jsonb_build_object('ok',true);
 END IF;
 response:=eoulleong.request_before_drop_points(p_subject,p_admin,p_test,p_op,p_data);
 IF p_op='bootstrap' AND jsonb_typeof(response->'me')='object' THEN
  RETURN jsonb_set(response,'{me,dropPoint}',COALESCE((SELECT drop_point FROM eoulleong.users WHERE id=(response->'me'->>'id')::uuid),'null'::jsonb));
 END IF;
 IF p_op='snapshot' AND jsonb_typeof(response->'proposals')='array' THEN
  RETURN jsonb_set(response,'{proposals}',COALESCE((
   SELECT jsonb_agg(item||jsonb_build_object('peerDrop',(
    -- Pin only (no address text) for the driver, from the gathering day until arrival.
    SELECT jsonb_build_object('lat',(u.drop_point->>'lat')::float8,'lng',(u.drop_point->>'lng')::float8,'kind',u.drop_point->>'kind')
    FROM eoulleong.return_proposals r JOIN eoulleong.participations p ON p.id=r.passenger_id JOIN eoulleong.users u ON u.id=p.user_id JOIN eoulleong.gatherings g ON g.id=r.gathering_id
    WHERE r.id=(item->>'id')::uuid AND item->>'myRole'='driver' AND r.status='accepted' AND r.arrived_at IS NULL
     AND now()>=g.starts_at-interval '12 hours' AND u.drop_point IS NOT NULL)) ORDER BY position)
   FROM jsonb_array_elements(response->'proposals') WITH ORDINALITY AS rows(item,position)),'[]'::jsonb));
 END IF;
 RETURN response;
END;
$fn$;
-- migrate-breakpoint
REVOKE ALL ON FUNCTION eoulleong.request_before_drop_points(text,boolean,boolean,text,jsonb),eoulleong.request(text,boolean,boolean,text,jsonb) FROM PUBLIC,anon,authenticated;
