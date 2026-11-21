-- New activity: 같이 운동하기 (badminton, running, home workouts…). Widens the activity checks and lets people mark it as an interest.
DO $$ DECLARE c record; BEGIN
 FOR c IN SELECT conrelid::regclass AS tbl,conname FROM pg_constraint WHERE contype='c' AND conrelid IN ('eoulleong.gatherings'::regclass,'eoulleong.post_plans'::regclass) AND pg_get_constraintdef(oid) LIKE '%커피와 수다%' LOOP
  EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I',c.tbl,c.conname);
 END LOOP;
END $$;
-- migrate-breakpoint
ALTER TABLE eoulleong.gatherings ADD CONSTRAINT gatherings_activity_check CHECK(activity IN ('같이 저녁 먹기','보드게임 한 판','동네 한 바퀴','커피와 수다','같이 운동하기'));
-- migrate-breakpoint
ALTER TABLE eoulleong.post_plans ADD CONSTRAINT post_plans_activity_check CHECK(activity IN ('같이 저녁 먹기','보드게임 한 판','동네 한 바퀴','커피와 수다','같이 운동하기'));
-- migrate-breakpoint
ALTER FUNCTION eoulleong.request(text,boolean,boolean,text,jsonb) RENAME TO request_before_exercise;
-- migrate-breakpoint
CREATE FUNCTION eoulleong.request(p_subject text,p_admin boolean,p_test boolean,p_op text,p_data jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql SET search_path=pg_catalog,eoulleong AS $fn$
DECLARE uid uuid; list text[];
BEGIN
 -- The older interest.set has a fixed activity list; handle the new activity here with the same rules.
 IF p_op='interest.set' AND p_data->>'activity'='같이 운동하기' THEN
  IF jsonb_typeof(p_data->'interested') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION '관심 있는 활동을 다시 골라 주세요.'; END IF;
  PERFORM eoulleong.request_before_exercise(p_subject,p_admin,p_test,'bootstrap','{}');
  SELECT id INTO uid FROM eoulleong.users WHERE subject=p_subject AND is_test=p_test;
  IF uid IS NULL THEN RAISE EXCEPTION 'AUTH:카카오 로그인이 필요해요.'; END IF;
  PERFORM eoulleong.bump_rate(uid,'interest',30);
  UPDATE eoulleong.users SET activity_interests=CASE WHEN (p_data->>'interested')::boolean THEN ARRAY(SELECT DISTINCT unnest(activity_interests||ARRAY['같이 운동하기'])) ELSE array_remove(activity_interests,'같이 운동하기') END WHERE id=uid RETURNING activity_interests INTO list;
  RETURN jsonb_build_object('activityInterests',to_jsonb(list));
 END IF;
 RETURN eoulleong.request_before_exercise(p_subject,p_admin,p_test,p_op,p_data);
END;
$fn$;
-- migrate-breakpoint
REVOKE ALL ON FUNCTION eoulleong.request_before_exercise(text,boolean,boolean,text,jsonb),eoulleong.request(text,boolean,boolean,text,jsonb) FROM PUBLIC,anon,authenticated;
