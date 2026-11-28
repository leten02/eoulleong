-- Official programs are discovery records, not gatherings hosted or booked by Eoulleong.
-- Their participant count is unknown and no participation/ride/chat rows are created.
CREATE TABLE eoulleong.official_programs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 slug text NOT NULL CHECK(length(slug) BETWEEN 3 AND 100),
 publisher text NOT NULL CHECK(length(publisher) BETWEEN 1 AND 100),
 title text NOT NULL CHECK(length(title) BETWEEN 2 AND 160),
 description text NOT NULL DEFAULT '' CHECK(length(description)<=1500),
 activity text NOT NULL CHECK(length(activity) BETWEEN 1 AND 80),
 starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL CHECK(ends_at>starts_at),
 place text NOT NULL CHECK(length(place) BETWEEN 1 AND 160), place_point jsonb,
 capacity integer CHECK(capacity BETWEEN 1 AND 10000),
 cost text NOT NULL DEFAULT '' CHECK(length(cost)<=300),
 source_url text NOT NULL CHECK(source_url ~ '^https://'),
 apply_url text NOT NULL CHECK(apply_url ~ '^https://'),
 registration_start date, registration_end date,
 eligibility text NOT NULL CHECK(length(eligibility) BETWEEN 1 AND 1000),
 selection text NOT NULL CHECK(length(selection) BETWEEN 1 AND 1000),
 cancellation text NOT NULL DEFAULT '' CHECK(length(cancellation)<=1000),
 contact text NOT NULL DEFAULT '' CHECK(length(contact)<=200),
 status text NOT NULL DEFAULT 'published' CHECK(status IN ('published','cancelled')),
 is_test boolean NOT NULL DEFAULT false,
 verified_at timestamptz NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(slug,is_test), UNIQUE(source_url,is_test),
 CHECK(registration_start IS NULL OR registration_end IS NULL OR registration_end>=registration_start)
);
-- migrate-breakpoint
ALTER TABLE eoulleong.official_programs ENABLE ROW LEVEL SECURITY;
-- migrate-breakpoint
REVOKE ALL ON eoulleong.official_programs FROM PUBLIC,anon,authenticated;
-- migrate-breakpoint
CREATE FUNCTION eoulleong.official_program_json(p eoulleong.official_programs) RETURNS jsonb
LANGUAGE sql STABLE SET search_path=pg_catalog,eoulleong AS $fn$
 SELECT jsonb_build_object(
  'id',p.id,'source','external','title',p.title,'description',p.description,'activity',p.activity,
  'date',to_char(p.starts_at AT TIME ZONE 'Asia/Seoul','YYYY-MM-DD'),
  'start',to_char(p.starts_at AT TIME ZONE 'Asia/Seoul','HH24:MI'),
  'end',to_char(p.ends_at AT TIME ZONE 'Asia/Seoul','HH24:MI'),
  'startsAt',p.starts_at,'endsAt',p.ends_at,'meetingPoint',p.place,'meetingLocation',p.place_point,
  'capacity',COALESCE(p.capacity,0),'cost',p.cost,'status','open','hostAlias',p.publisher,
  'rideTimes','[]'::jsonb,'faces','[]'::jsonb,'isExample',false,
  'external',jsonb_build_object('publisher',p.publisher,'sourceUrl',p.source_url,'applyUrl',p.apply_url,
    'registrationStart',p.registration_start,'registrationEnd',p.registration_end,
    'eligibility',p.eligibility,'selection',p.selection,'cancellation',p.cancellation,'contact',p.contact,
    'checkedAt',to_char(p.verified_at AT TIME ZONE 'Asia/Seoul','YYYY-MM-DD')));
$fn$;
-- migrate-breakpoint
REVOKE ALL ON FUNCTION eoulleong.official_program_json(eoulleong.official_programs) FROM PUBLIC,anon,authenticated;
-- migrate-breakpoint
ALTER FUNCTION eoulleong.request(text,boolean,boolean,text,jsonb) RENAME TO request_before_official_programs;
-- migrate-breakpoint
CREATE FUNCTION eoulleong.request(p_subject text,p_admin boolean,p_test boolean,p_op text,p_data jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql SET search_path=pg_catalog,eoulleong AS $fn$
DECLARE response jsonb; programs jsonb;
BEGIN
 response:=eoulleong.request_before_official_programs(p_subject,p_admin,p_test,p_op,p_data);
 IF p_op='bootstrap' THEN
  SELECT COALESCE(jsonb_agg(eoulleong.official_program_json(p) ORDER BY p.starts_at),'[]'::jsonb) INTO programs
  FROM eoulleong.official_programs p WHERE p.is_test=p_test AND p.status='published' AND p.ends_at>now();
  -- Separate field keeps old clients from mistaking an external form for an internal RSVP.
  response:=response||jsonb_build_object('externalEvents',programs);
 END IF;
 RETURN response;
END;
$fn$;
-- migrate-breakpoint
REVOKE ALL ON FUNCTION eoulleong.request_before_official_programs(text,boolean,boolean,text,jsonb),eoulleong.request(text,boolean,boolean,text,jsonb) FROM PUBLIC,anon,authenticated;
