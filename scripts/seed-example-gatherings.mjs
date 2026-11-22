import { createHash } from "node:crypto";
import { database } from "../server/community-db.mjs";
const sql = await database(process.env.DATABASE_URL),
  subject = "seed:example-gatherings:v1";
const examples = [
  {
    key: "dinner",
    title: "옥천역에서 만나 밥 한 끼",
    activity: "같이 저녁 먹기",
    offset: 3,
    start: "18:30",
    end: "20:00",
    returnTime: "20:20",
    capacity: 6,
    place: {
      id: "11252460",
      name: "옥천역",
      address: "충북 옥천군 옥천읍 옥천로 1624",
      lat: 36.298060336852,
      lng: 127.565597314127,
    },
    copy: "옥천역에서 만나 근처에서 저녁을 먹는 구성의 예시예요.",
  },
  {
    key: "poetry-walk",
    title: "문학관 앞에서 동네 한 바퀴",
    activity: "동네 한 바퀴",
    offset: 4,
    start: "18:00",
    end: "19:00",
    returnTime: "19:20",
    capacity: 4,
    place: {
      id: "17399010",
      name: "정지용문학관",
      address: "충북 옥천군 옥천읍 향수길 56",
      lat: 36.3149312202121,
      lng: 127.581932034762,
    },
    copy: "문학관 앞에서 만나 구읍을 가볍게 걷는 구성의 예시예요. 시설 입장이나 예약은 포함하지 않아요.",
  },
  {
    key: "coffee",
    title: "책 한 권, 커피 한 잔",
    activity: "커피와 수다",
    offset: 5,
    start: "18:30",
    end: "19:30",
    returnTime: "19:50",
    capacity: 4,
    place: {
      id: "18698772",
      name: "옥천군민도서관",
      address: "충북 옥천군 옥천읍 관성로4길 10",
      lat: 36.30042380297214,
      lng: 127.57492169385762,
    },
    copy: "도서관 앞에서 만나 근처 카페로 이동하는 구성의 예시예요. 도서관 내부 행사나 카페 예약이 아니에요.",
  },
  {
    key: "tradition",
    title: "구읍 산책하고 이야기해요",
    activity: "동네 한 바퀴",
    offset: 6,
    start: "15:00",
    end: "16:30",
    returnTime: "16:50",
    capacity: 6,
    place: {
      id: "1279406567",
      name: "옥천전통문화체험관",
      address: "충북 옥천군 옥천읍 향수길 100",
      lat: 36.316538405891464,
      lng: 127.58554184023446,
    },
    copy: "체험관 앞을 만남 장소로 삼는 구읍 산책 예시예요. 체험 프로그램 신청이나 시설 예약과는 무관해요.",
  },
  {
    key: "evening-walk",
    title: "저녁 먹고 가볍게 걸어요",
    activity: "동네 한 바퀴",
    offset: 8,
    start: "18:30",
    end: "19:30",
    returnTime: "19:50",
    capacity: 5,
    place: {
      id: "26899846",
      name: "옥천국민체육센터",
      address: "충북 옥천군 옥천읍 동부로 39-1",
      lat: 36.306316552331,
      lng: 127.578104732191,
    },
    copy: "체육센터 앞에서 만나 주변을 걷는 구성의 예시예요. 시설 이용이나 예약은 포함하지 않아요.",
  },
];
try {
  if (process.argv.includes("--remove")) {
    const r = await sql.unsafe(
      "UPDATE eoulleong.gatherings SET status='cancelled' WHERE is_example AND host_id IN(SELECT id FROM eoulleong.users WHERE subject=$1) RETURNING id",
      [subject],
    );
    console.log(`Archived ${r.length} example meetings`);
  } else
    await sql.begin(async (tx) => {
      const [host] = await tx.unsafe(
        "INSERT INTO eoulleong.users(subject,is_test) VALUES($1,false) ON CONFLICT(subject) DO UPDATE SET last_seen=now() RETURNING id,is_test",
        [subject],
      );
      if (host.is_test) throw Error("Unexpected example host");
      for (const x of examples) {
        const digest = createHash("sha256")
            .update(subject + ":" + x.key)
            .digest("hex"),
          clientId = [
            digest.slice(0, 8),
            digest.slice(8, 12),
            digest.slice(12, 16),
            digest.slice(16, 20),
            digest.slice(20, 32),
          ].join("-");
        const date = new Date(Date.now() + x.offset * 86400000 + 9 * 3600000)
          .toISOString()
          .slice(0, 10);
        await tx.unsafe(
          `INSERT INTO eoulleong.gatherings(host_id,client_id,title,description,activity,starts_at,ends_at,place,capacity,cost,return_times,is_test,place_point,is_example) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,false,$12::jsonb,true) ON CONFLICT(host_id,client_id) DO UPDATE SET title=EXCLUDED.title,description=EXCLUDED.description,starts_at=EXCLUDED.starts_at,ends_at=EXCLUDED.ends_at,place_point=EXCLUDED.place_point,status='open' WHERE eoulleong.gatherings.is_example`,
          [
            host.id,
            clientId,
            "[예시] " + x.title,
            "실제 모집이 아닌 화면 확인용 약속입니다. 참여·대화·귀가 신청을 받지 않습니다. " +
              x.copy,
            x.activity,
            date + "T" + x.start + ":00+09:00",
            date + "T" + x.end + ":00+09:00",
            x.place.name,
            x.capacity,
            "예시 일정 · 실제 비용·예약 없음",
            [x.returnTime],
            JSON.stringify(x.place),
          ],
        );
      }
      console.log(`Saved ${examples.length} labelled example meetings; no participants added`);
    });
} finally {
  await sql.end();
}
